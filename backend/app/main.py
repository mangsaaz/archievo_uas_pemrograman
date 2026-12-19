"""Aplikasi FastAPI Archievo."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from .config import settings
from .db import TursoError, ping
from .routers import achievements, admin, auth, notifications, organizations, files, documentation, public, reports, student_portfolio, students, trainings
from .schema import create_schema
from .services.uploads import get_upload, migrate_local_uploads


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        create_schema()
        migrated = migrate_local_uploads()
        print(f"[db] Turso OK, SQLite versi {ping()} — {migrated} file lokal dimigrasikan ke BLOB")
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


for module in (auth, students, achievements, organizations, trainings, admin, reports, documentation, student_portfolio, public, notifications, files):
    app.include_router(module.router)


@app.get("/uploads/{folder}/{filename}", tags=["Berkas"], include_in_schema=False)
def serve_upload(folder: str, filename: str):
    """Hanya foto profil dan sertifikat portofolio publik yang disajikan tanpa token."""
    # Dokumen bukti (achievements/organizations/trainings) hanya lewat /api/files dengan token.
    if folder not in {"profiles"}:
        return JSONResponse(status_code=403, content={"detail": "Gunakan endpoint berautentikasi."})
    blob = get_upload(f"{folder}/{filename}")
    if not blob:
        return JSONResponse(status_code=404, content={"detail": "Berkas tidak ditemukan di database Turso."})
    return Response(
        content=blob["data"],
        media_type=blob["file_type"],
        headers={"Content-Disposition": f'inline; filename="{blob["file_name"]}"'},
    )

@app.get("/api/health", tags=["Sistem"])
def health():
    try:
        version = ping()
        return {"status": "ok", "database": "turso", "sqlite_version": version}
    except TursoError as exc:
        return JSONResponse(status_code=503, content={"status": "error", "detail": str(exc)})
