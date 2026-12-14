"""Application configuration using pydantic-settings."""

from functools import lru_cache
from pathlib import Path
from typing import Dict, List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central settings loaded from environment variables and .env file."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"  # "development" or "production"
    groq_api_key: str = Field(..., min_length=1)
    llm_model: str = "llama-3.1-8b-instant"
    embed_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    chunk_size: int = 512
    chunk_overlap: int = 50
    top_k: int = 5
    chroma_dir: str = "./data/chroma"
    sqlite_path: str = "./data/memory.db"
    database_url: str = "sqlite+aiosqlite:///./data/intelliquery.db"
    cache_threshold: float = 0.92
    cache_ttl: int = 3600

    # Auth & Security
    jwt_secret: str = Field(..., min_length=16)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    frontend_origin: str = ""

    # Tunable confidence thresholds (M4.3)
    confidence_high_sim: float = 0.55
    confidence_medium_sim: float = 0.35

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def cors_origins(self) -> List[str]:
        """Return explicit CORS origins.

        Same-origin requests (single container serving static + /api) do not need CORS.
        In development, allow Vite's dev origin if FRONTEND_ORIGIN is unset.
        In production, only allow an explicit FRONTEND_ORIGIN (never wildcard '*').
        """
        origin = self.frontend_origin.strip()
        if origin and origin != "*":
            return [origin]
        if not self.is_production:
            return ["http://localhost:5173"]
        return []

    @property
    def confidence_thresholds(self) -> Dict[str, float]:
        return {
            "high_sim": self.confidence_high_sim,
            "medium_sim": self.confidence_medium_sim,
        }

    def ensure_dirs(self) -> None:
        """Create local persistence directories if they do not exist."""
        Path(self.chroma_dir).mkdir(parents=True, exist_ok=True)
        Path(self.sqlite_path).parent.mkdir(parents=True, exist_ok=True)
        Path("./data/uploads").mkdir(parents=True, exist_ok=True)


@lru_cache()
def get_settings() -> Settings:
    """Return cached Settings instance (fails fast if required secrets are missing)."""
    return Settings()
