"""Dokumentasi tambahan (banyak berkas) untuk prestasi, organisasi, dan pelatihan."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..db import execute, insert, query_one
from ..security import current_user, owned_record
from ..services.documentation import kind_meta, list_documentation
from ..services.helpers import log_activity
from ..services.uploads import delete_upload, save_upload

router = APIRouter(prefix="/api/documentation", tags=["Dokumentasi"])

# Dokumentasi hanya mendukung foto; berkas bukti/sertifikat tetap menerima PDF.
DOCUMENTATION_MIME = {"image/jpeg", "image/png"}


@router.get("/{kind}/{record_id}")
def read_documentation(kind: str, record_id: int, user=Depends(current_user)):
    table, _, _ = kind_meta(kind)
    owned_record(table, record_id, user)
    return list_documentation(kind, record_id)


@router.post("/{kind}/{record_id}", status_code=201)
def add_documentation(
    kind: str,
    record_id: int,
    file: UploadFile = File(...),
    user=Depends(current_user),
):
    table, folder, noun = kind_meta(kind)
    record = owned_record(table, record_id, user)
    if (file.content_type or "").lower() not in DOCUMENTATION_MIME:
        raise HTTPException(
            status_code=400,
            detail="Dokumentasi hanya mendukung berkas gambar (JPG atau PNG).",
        )
    meta = save_upload(file, folder)
    document_id = insert(
        """insert into documentation_files
           (kind, record_id, user_id, file_name, file_path, file_type, file_size)
           values (?, ?, ?, ?, ?, ?, ?)""",
        (kind, record_id, record["user_id"], meta["file_name"], meta["file_path"],
         meta["file_type"], meta["file_size"]),
    )
    log_activity(
        user["id"], "update", f"Menambah dokumentasi {noun} #{record_id}",
        table, record_id, after_data={"documentation": meta["file_name"]},
    )
    return {"id": document_id, "kind": kind, "record_id": record_id, **meta}


@router.delete("/{kind}/{record_id}/{document_id}", status_code=204)
def remove_documentation(
    kind: str,
    record_id: int,
    document_id: int,
    user=Depends(current_user),
):
    table, _, noun = kind_meta(kind)
    owned_record(table, record_id, user)
    row = query_one(
        "select * from documentation_files where id=? and kind=? and record_id=?",
        (document_id, kind, record_id),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Dokumentasi tidak ditemukan.")
    delete_upload(row["file_path"])
    execute("delete from documentation_files where id=?", (document_id,))
    log_activity(
        user["id"], "update", f"Menghapus dokumentasi {noun} #{record_id}",
        table, record_id, before_data={"documentation": row["file_name"]},
    )
    return None


__all__ = ["router", "delete_documentation"]
