"""Validasi dan penyimpanan file unggahan sesuai PRD bagian 8."""
from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from ..config import settings

MAGIC_PREFIXES = {
    "application/pdf": (b"%PDF",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
}


def save_upload(file: UploadFile, folder: str) -> dict[str, object]:
    """Validasi MIME + ukuran, simpan dengan nama acak, kembalikan metadata."""
    if folder not in {"profiles", "achievements", "organizations", "trainings"}:
        raise HTTPException(status_code=400, detail="Folder upload tidak dikenali.")

    mime = (file.content_type or "").lower()
    if mime not in settings.allowed_mime:
        raise HTTPException(
            status_code=400,
            detail="Format file harus PDF, JPG, JPEG, atau PNG.",
        )

    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=400, detail="Ukuran file maksimum 5 MB.")
    if not data:
        raise HTTPException(status_code=400, detail="File kosong.")

    if not data.startswith(MAGIC_PREFIXES[mime]):
        raise HTTPException(
            status_code=400,
            detail="Isi file tidak sesuai dengan tipe yang diklaim (validasi MIME gagal).",
        )

    extension = settings.allowed_mime[mime]
    stored_name = f"{uuid.uuid4().hex}{extension}"
    target_dir = settings.upload_dir / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / stored_name).write_bytes(data)

    return {
        "file_name": Path(file.filename or stored_name).name,
        "file_path": f"{folder}/{stored_name}",
        "file_type": mime,
        "file_size": len(data),
    }


def resolve_path(relative: str) -> Path:
    path = (settings.upload_dir / relative).resolve()
    if not str(path).startswith(str(settings.upload_dir.resolve())):
        raise HTTPException(status_code=400, detail="Path file tidak valid.")
    return path


def delete_upload(relative: str | None) -> None:
    if not relative:
        return
    try:
        resolve_path(relative).unlink(missing_ok=True)
    except HTTPException:
        return
