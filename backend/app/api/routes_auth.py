"""Authentication endpoints: register, login, refresh (with rotation), logout, and me."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, limiter
from app.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.db.models import RefreshToken, User


router = APIRouter(prefix="/auth", tags=["Auth"])


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    display_name: str = Field(..., min_length=1, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


class UserPublic(BaseModel):
    id: str
    email: str
    display_name: str
    created_at: datetime
    last_login_at: Optional[datetime] = None


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserPublic


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        samesite="lax",
        secure=settings.is_production,
        max_age=settings.refresh_token_expire_days * 86400,
        path="/",
    )


def _to_public_user(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def register(
    request: Request,
    response: Response,
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new user account and issue access + refresh tokens."""
    if len(body.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    normalized_email = body.email.lower().strip()
    existing = await db.execute(select(User).where(User.email == normalized_email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    user = User(
        email=normalized_email,
        hashed_password=hash_password(body.password),
        display_name=body.display_name.strip(),
        created_at=now,
        last_login_at=now,
    )
    db.add(user)
    await db.flush()

    access_token = create_access_token(user.id)
    refresh_token, jti, expires_at = create_refresh_token(user.id)
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=expires_at))
    await db.commit()
    await db.refresh(user)

    _set_refresh_cookie(response, refresh_token)
    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_to_public_user(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
@limiter.limit("5/minute")
async def login(
    request: Request,
    response: Response,
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate with email and password, returning access + refresh tokens."""
    normalized_email = body.email.lower().strip()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()

    if user is None or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user.last_login_at = datetime.now(timezone.utc)
    access_token = create_access_token(user.id)
    refresh_token, jti, expires_at = create_refresh_token(user.id)
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=expires_at))
    await db.commit()
    await db.refresh(user)

    _set_refresh_cookie(response, refresh_token)
    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=_to_public_user(user),
    )


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh(
    request: Request,
    response: Response,
    body: Optional[RefreshRequest] = None,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Rotate refresh token and issue a fresh access_token + refresh_token pair."""
    token = (body.refresh_token if body and body.refresh_token else None) or request.cookies.get(
        "refresh_token"
    )
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is missing.",
        )

    try:
        payload = decode_token(token, expected_type="refresh")
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    jti = payload.get("jti")
    user_id = str(payload["sub"])
    if not jti:
        raise HTTPException(status_code=401, detail="Invalid refresh token.")

    rt_res = await db.execute(select(RefreshToken).where(RefreshToken.jti == jti))
    stored_rt = rt_res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if stored_rt is None or stored_rt.revoked:
        raise HTTPException(status_code=401, detail="Refresh token has been revoked.")

    expires_at = stored_rt.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(status_code=401, detail="Refresh token expired.")

    user_res = await db.execute(select(User).where(User.id == user_id))
    user = user_res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found.")

    # Rotate: revoke old token and issue new pair
    stored_rt.revoked = True
    new_access = create_access_token(user.id)
    new_refresh, new_jti, new_exp = create_refresh_token(user.id)
    db.add(RefreshToken(jti=new_jti, user_id=user.id, expires_at=new_exp))
    await db.commit()

    _set_refresh_cookie(response, new_refresh)
    return AuthTokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        user=_to_public_user(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    body: Optional[RefreshRequest] = None,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Revoke the active refresh token and clear the httpOnly cookie."""
    token = (body.refresh_token if body and body.refresh_token else None) or request.cookies.get(
        "refresh_token"
    )
    if token:
        try:
            payload = decode_token(token, expected_type="refresh")
            jti = payload.get("jti")
            if jti:
                rt_res = await db.execute(select(RefreshToken).where(RefreshToken.jti == jti))
                stored_rt = rt_res.scalar_one_or_none()
                if stored_rt is not None:
                    stored_rt.revoked = True
                    await db.commit()
        except ValueError:
            pass

    response.delete_cookie("refresh_token", path="/")


@router.get("/me", response_model=UserPublic)
async def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user's profile."""
    return _to_public_user(current_user)
