"""Penyajian file privat: autentikasi wajib, cek kepemilikan, admin boleh akses."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from ..config import settings
from ..db import query_one
from ..security import current_user
from ..services.uploads import get_upload

router = APIRouter(prefix="/api/files", tags=["Berkas Privat"])


@router.get("/{folder}/{filename}")
def private_file(folder: str, filename: str, user=Depends(current_user)):
    if folder not in {"profiles", "achievements", "organizations", "trainings"}:
        raise HTTPException(status_code=404, detail="File tidak ditemukan.")

    relative = f"{folder}/{filename}"
    allowed = False

    if folder == "achievements":
        doc = query_one(
            "select d.file_path, a.user_id from achievement_documents d"
            " join achievements a on a.id=d.achievement_id where d.file_path=?",
            (relative,),
        )
        allowed = bool(doc and (user["role"] == "admin" or doc["user_id"] == user["id"]))
    elif folder == "organizations":
        row = query_one("select user_id,document_file from organizations where document_file=?", (relative,))
        allowed = bool(row and (user["role"] == "admin" or row["user_id"] == user["id"]))
    elif folder == "trainings":
        row = query_one("select user_id,certificate_file from trainings where certificate_file=?", (relative,))
        allowed = bool(row and (user["role"] == "admin" or row["user_id"] == user["id"]))
    elif folder == "profiles":
        row = query_one("select user_id,photo,cv_file from student_profiles where photo=? or cv_file=?", (relative, relative))
        allowed = bool(row and (user["role"] == "admin" or row["user_id"] == user["id"] or relative == row["photo"]))

    if not allowed:
        # Dokumentasi tambahan menyimpan banyak berkas per pengajuan.
        doc = query_one("select user_id from documentation_files where file_path=?", (relative,))
        allowed = bool(doc and (user["role"] == "admin" or doc["user_id"] == user["id"]))

    if not allowed:
        raise HTTPException(status_code=403, detail="Anda tidak berhak mengakses file ini.")

    blob = get_upload(relative)
    if not blob:
        raise HTTPException(status_code=404, detail="File tidak ada di database Turso.")
    return Response(
        content=blob["data"],
        media_type=blob["file_type"],
        headers={"Content-Disposition": f'inline; filename="{blob["file_name"]}"'},
    )


@router.get("/admin/{kind}/{record_id}")
def admin_record_file(kind: str, record_id: int, user=Depends(current_user)):
    """Admin membuka dokumen organisasi/pelatihan untuk keperluan verifikasi."""
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat membuka dokumen ini.")
    column = {"organization": ("organizations", "document_file"),
              "training": ("trainings", "certificate_file")}.get(kind)
    if not column:
        raise HTTPException(status_code=404, detail="Jenis dokumen tidak dikenal.")
    table, field = column
    row = query_one(f"select {field} as path from {table} where id = ?", (record_id,))
    if not row or not row["path"]:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan.")
    return {"url": f"/api/files/{row['path']}", "path": row["path"]}
