"""FastAPI application entrypoint serving /api routes and static React frontend."""

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from alembic import command
from alembic.config import Config
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.analytics import routes_analytics
from app.api import deps, routes_auth, routes_documents, routes_eval, routes_query
from app.config import get_settings
from app.core import embeddings


def _run_migrations() -> None:
    """Run Alembic migrations to head programmatically on startup."""
    alembic_ini = Path(__file__).resolve().parents[1] / "alembic.ini"
    alembic_cfg = Config(str(alembic_ini))
    alembic_cfg.set_main_option(
        "script_location",
        str(alembic_ini.parent / "alembic"),
    )
    command.upgrade(alembic_cfg, "head")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Validate secrets, run Alembic migrations, pre-load embeddings, and rebuild BM25."""
    settings = get_settings()
    settings.ensure_dirs()
    await asyncio.to_thread(_run_migrations)
    embeddings.get_embedding_model()
    routes_documents.rebuild_bm25_from_store()
    yield


def create_app() -> FastAPI:
    """Construct the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title="IntelliQuery",
        version="2.0.0",
        description="Multi-User Intelligent Document Query System with Multi-Agent RAG Architecture",
        lifespan=lifespan,
    )

    app.state.limiter = deps.limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    # CORS is only needed for split deployments (e.g. Vite dev server on :5173);
    # single-container deployments serve frontend + /api on the same origin.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(routes_auth.router, prefix="/api")
    app.include_router(routes_documents.router, prefix="/api")
    app.include_router(routes_query.router, prefix="/api")
    app.include_router(routes_eval.router, prefix="/api")
    app.include_router(routes_analytics.router, prefix="/api")

    @app.get("/api/health", tags=["System"])
    async def health() -> dict:
        return {
            "status": "healthy",
            "embedding_model_loaded": embeddings.is_model_loaded(),
        }

    # Mount static SPA assets and catch-all fallback AFTER all /api routes
    static_dir = Path("static")
    if static_dir.is_dir():
        assets_dir = static_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        index_file = static_dir / "index.html"

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa_fallback(full_path: str):
            if full_path.startswith("api/") or full_path == "api":
                raise HTTPException(status_code=404, detail="Not Found")
            candidate = static_dir / full_path
            if full_path and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(index_file)

    return app


app = create_app()
