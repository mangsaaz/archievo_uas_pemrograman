"""Profil mahasiswa: lihat, ubah, hitung kelengkapan, upload foto/CV."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..db import execute, query_one
from ..schemas import ProfileUpdate
from ..security import require_student
from ..services.helpers import log_activity
from ..services.uploads import delete_upload, save_upload

router = APIRouter(prefix="/api/profile", tags=["Profil Mahasiswa"])

COMPLETENESS_FIELDS = [
    "full_name", "nim", "phone", "study_program", "faculty", "generation",
    "photo", "bio", "address", "linkedin_url", "skills",
]


def _serialize(row: dict) -> dict:
    for field in ("skills", "languages"):
        raw = row.get(field)
        try:
            row[field] = json.loads(raw) if raw else []
        except (TypeError, json.JSONDecodeError):
            row[field] = []
    row["is_public"] = bool(row.get("is_public"))
    row["show_contact"] = bool(row.get("show_contact"))
    row["completeness"] = round(
        sum(1 for field in COMPLETENESS_FIELDS if row.get(field)) / len(COMPLETENESS_FIELDS) * 100
    )
    return row


def _profile(user_id: int) -> dict:
    row = query_one("select * from student_profiles where user_id = ?", (user_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Profil tidak ditemukan.")
    return row


@router.get("")
def get_profile(user=Depends(require_student)):
    result = _serialize(_profile(user["id"]))
    result["email"] = user["email"]
    return result


@router.put("")
def update_profile(data: ProfileUpdate, user=Depends(require_student)):
    payload = data.model_dump(exclude_unset=True)
    if not payload:
        raise HTTPException(status_code=422, detail="Tidak ada data yang diubah.")

    columns: list[str] = []
    values: list[object] = []
    for key, value in payload.items():
        if key in ("skills", "languages"):
            value = json.dumps(value or [])
        elif key in ("is_public", "show_contact"):
            value = 1 if value else 0
        columns.append(f"{key} = ?")
        values.append(value)
    columns.append("updated_at = datetime('now')")
    execute(
        f"update student_profiles set {', '.join(columns)} where user_id = ?",
        [*values, user["id"]],
    )
    log_activity(user["id"], "update", "Memperbarui profil.", "student_profiles", user["id"])
    return _serialize(_profile(user["id"]))


@router.post("/photo")
def upload_photo(file: UploadFile = File(...), user=Depends(require_student)):
    if (file.content_type or "").lower() not in {"image/jpeg", "image/png"}:
        raise HTTPException(status_code=400, detail="Foto harus berupa JPG atau PNG.")
    profile = _profile(user["id"])
    meta = save_upload(file, "profiles")
    delete_upload(profile.get("photo"))
    execute(
        "update student_profiles set photo = ?, updated_at = datetime('now') where user_id = ?",
        (meta["file_path"], user["id"]),
    )
    return {"photo": meta["file_path"], "message": "Foto profil diperbarui."}


@router.post("/cv")
def upload_cv(file: UploadFile = File(...), user=Depends(require_student)):
    if (file.content_type or "").lower() != "application/pdf":
        raise HTTPException(status_code=400, detail="CV harus berupa file PDF.")
    profile = _profile(user["id"])
    meta = save_upload(file, "profiles")
    delete_upload(profile.get("cv_file"))
    execute(
        "update student_profiles set cv_file = ?, updated_at = datetime('now') where user_id = ?",
        (meta["file_path"], user["id"]),
    )
    return {"cv_file": meta["file_path"], "message": "CV berhasil diunggah."}
