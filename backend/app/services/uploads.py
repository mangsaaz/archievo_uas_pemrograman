"""Validasi dan penyimpanan file unggahan sebagai BLOB di Turso."""
from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from ..db import execute, query_one
from ..config import settings

MAGIC_PREFIXES = {
    "application/pdf": (b"%PDF",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
}


def save_upload(file: UploadFile, folder: str) -> dict[str, object]:
    """Validasi MIME/signature lalu simpan bytes file ke BLOB Turso."""
    if folder not in {"profiles", "achievements", "organizations", "trainings"}:
        raise HTTPException(status_code=400, detail="Folder upload tidak dikenali.")

    mime = (file.content_type or "").lower()
    if mime not in settings.allowed_mime:
        raise HTTPException(status_code=400, detail="Format file harus PDF, JPG, JPEG, atau PNG.")

    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=400, detail="Ukuran file maksimum 5 MB.")
    if not data:
        raise HTTPException(status_code=400, detail="File kosong.")
    if not data.startswith(MAGIC_PREFIXES[mime]):
        raise HTTPException(status_code=400, detail="Isi file tidak sesuai dengan tipe yang diklaim (validasi MIME gagal).")

    extension = settings.allowed_mime[mime]
    stored_name = f"{uuid.uuid4().hex}{extension}"
    file_path = f"{folder}/{stored_name}"
    file_name = Path(file.filename or stored_name).name
    execute(
        "insert into file_blobs (file_path, file_name, file_type, file_size, data) values (?, ?, ?, ?, ?)",
        (file_path, file_name, mime, len(data), data),
    )
    return {"file_name": file_name, "file_path": file_path, "file_type": mime, "file_size": len(data)}


def get_upload(relative: str) -> dict | None:
    return query_one("select * from file_blobs where file_path = ?", (relative,))


def migrate_local_uploads() -> int:
    """Migrasikan upload lama dari disk ke Turso sekali saja jika masih ada."""
    count = 0
    root = settings.upload_dir
    for folder in ("profiles", "achievements", "organizations", "trainings"):
        directory = root / folder
        if not directory.is_dir():
            continue
        for path in directory.iterdir():
            if not path.is_file() or path.name == ".gitkeep":
                continue
            relative = f"{folder}/{path.name}"
            if get_upload(relative):
                continue
            data = path.read_bytes()
            suffix = path.suffix.lower()
            mime = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}.get(suffix)
            if mime:
                execute("insert into file_blobs (file_path, file_name, file_type, file_size, data) values (?, ?, ?, ?, ?)",
                        (relative, path.name, mime, len(data), data))
                count += 1
    return count


def delete_upload(relative: str | None) -> None:
    if relative:
        execute("delete from file_blobs where file_path = ?", (relative,))
