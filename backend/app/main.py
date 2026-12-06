"""Aplikasi FastAPI Archievo."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .config import settings
from .db import TursoError, ping
from .routers import achievements, admin, auth, notifications, organizations, files, public, reports, students, trainings
from .schema import create_schema


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        create_schema()
        print(f"[db] Turso OK, SQLite versi {ping()}")
    except TursoError as exc:  # pragma: no cover - butuh kredensial
        print(f"[db] GAGAL menyiapkan skema: {exc}")
    yield


app = FastAPI(
    title="Archievo API",
    description="Backend Student Achievement & Portfolio System (Turso + FastAPI)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(TursoError)
async def turso_error_handler(request: Request, exc: TursoError):
    return JSONResponse(status_code=503, content={"detail": "Database sedang tidak tersedia."})


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = ".".join(str(part) for part in err["loc"][1:]) or "input"
        errors.append({"field": field, "message": err["msg"]})
    return JSONResponse(status_code=422, content={"detail": errors})


for module in (auth, students, achievements, organizations, trainings, admin, reports, public, notifications, files):
    app.include_router(module.router)


@app.get("/uploads/{folder}/{filename}", tags=["Berkas"], include_in_schema=False)
def serve_upload(folder: str, filename: str):
    """Hanya foto profil dan sertifikat portofolio publik yang disajikan tanpa token."""
    # Dokumen bukti (achievements/organizations/trainings) hanya lewat /api/files dengan token.
    if folder not in {"profiles"}:
        return JSONResponse(status_code=403, content={"detail": "Gunakan endpoint berautentikasi."})
    path = settings.upload_dir / folder / filename
    if not path.is_file():
        return JSONResponse(status_code=404, content={"detail": "Berkas tidak ditemukan."})
    return FileResponse(path)

@app.get("/api/health", tags=["Sistem"])
def health():
    try:
        version = ping()
        return {"status": "ok", "database": "turso", "sqlite_version": version}
    except TursoError as exc:
        return JSONResponse(status_code=503, content={"status": "error", "detail": str(exc)})
