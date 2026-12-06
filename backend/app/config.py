"""Konfigurasi aplikasi, dibaca dari file .env."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _pick(*names: str) -> str:
    for name in names:
        value = os.getenv(name)
        if value:
            return value.strip().strip("'\"")
    return ""


class Settings:
    def __init__(self) -> None:
        database_url = _pick("TURSO_DATABASE_URL", "DATABASE_URL")
        if not database_url:
            raise RuntimeError(
                "DATABASE_URL / TURSO_DATABASE_URL belum diisi di backend/.env"
            )
        # Endpoint HTTP pipeline Turso memakai skema https.
        self.turso_url = (
            database_url.replace("libsql://", "https://")
            .replace("http://", "https://")
            .rstrip("/")
            + "/v2/pipeline"
        )
        self.turso_token = _pick("TURSO_AUTH_TOKEN", "DATABASE_TOKEN")
        if not self.turso_token:
            raise RuntimeError("DATABASE_TOKEN / TURSO_AUTH_TOKEN belum diisi di backend/.env")

        self.jwt_secret = _pick("JWT_SECRET") or "dev-secret-ganti-di-produksi-archievo"
        self.jwt_algorithm = "HS256"
        self.access_token_minutes = int(_pick("ACCESS_TOKEN_MINUTES") or "720")

        self.upload_dir = BASE_DIR / "uploads"
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        for folder in ("profiles", "achievements", "organizations", "trainings"):
            (self.upload_dir / folder).mkdir(parents=True, exist_ok=True)

        self.max_upload_bytes = 5 * 1024 * 1024
        self.allowed_mime = {
            "application/pdf": ".pdf",
            "image/jpeg": ".jpg",
            "image/png": ".png",
        }
        self.cors_origins = [
            origin.strip()
            for origin in (_pick("CORS_ORIGINS") or "*").split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
