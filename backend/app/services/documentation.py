"""Operasi tabel dokumentasi tambahan (banyak berkas per pengajuan)."""
from __future__ import annotations

from fastapi import HTTPException

from ..db import execute, query_all
from .uploads import delete_upload

# kind -> (nama tabel, folder BLOB, kata benda untuk log)
KINDS: dict[str, tuple[str, str, str]] = {
    "achievement": ("achievements", "achievements", "prestasi"),
    "organization": ("organizations", "organizations", "organisasi"),
    "training": ("trainings", "trainings", "pelatihan"),
}


def kind_meta(kind: str) -> tuple[str, str, str]:
    meta = KINDS.get(kind)
    if not meta:
        raise HTTPException(status_code=404, detail="Jenis dokumentasi tidak dikenal.")
    return meta


def list_documentation(kind: str, record_id: int) -> list[dict]:
    return query_all(
        "select id, kind, record_id, file_name, file_path, file_type, file_size, created_at"
        " from documentation_files where kind=? and record_id=? order by id",
        (kind, record_id),
    )


def delete_documentation(kind: str, record_id: int) -> int:
    """Hapus semua dokumentasi (baris + BLOB) milik satu record.

    Dipakai saat pengajuan dihapus agar tidak ada berkas yatim di penyimpanan.
    """
    rows = query_all(
        "select id, file_path from documentation_files where kind=? and record_id=?",
        (kind, record_id),
    )
    for row in rows:
        delete_upload(row["file_path"])
    if rows:
        execute("delete from documentation_files where kind=? and record_id=?", (kind, record_id))
    return len(rows)
