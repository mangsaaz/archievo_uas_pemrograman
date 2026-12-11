"""Profil mahasiswa: lihat, ubah, hitung kelengkapan, upload foto/CV."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..db import execute, insert, query_all, query_one
from ..schemas import ContactIn, ContactUpdate, ProfileUpdate
from ..security import require_student
from ..services.contacts import contacts_for, migrate_legacy_contacts, serialize_contact
from ..services.helpers import log_activity
from ..services.uploads import delete_upload, save_upload

router = APIRouter(prefix="/api/profile", tags=["Profil Mahasiswa"])

COMPLETENESS_FIELDS = [
    "full_name", "nim", "phone", "study_program", "faculty", "generation",
    "photo", "bio", "address", "contacts", "skills",
]


def _serialize(row: dict, contacts: list[dict] | None = None) -> dict:
    for field in ("skills", "languages"):
        raw = row.get(field)
        try:
            row[field] = json.loads(raw) if raw else []
        except (TypeError, json.JSONDecodeError):
            row[field] = []
    row["is_public"] = bool(row.get("is_public"))
    row.pop("show_contact", None)
    if contacts is not None:
        row["contacts"] = contacts
    filled = [bool(row.get(field)) for field in COMPLETENESS_FIELDS]
    row["completeness"] = round(sum(filled) / len(COMPLETENESS_FIELDS) * 100)
    return row


def _profile(user_id: int) -> dict:
    row = query_one("select * from student_profiles where user_id = ?", (user_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Profil tidak ditemukan.")
    return row


def _profile_with_contacts(user_id: int) -> dict:
    row = _profile(user_id)
    stored = query_all(
        "select * from profile_contacts where user_id = ? order by sort_order, id",
        (user_id,),
    )
    if stored:
        contacts = [serialize_contact(item) for item in stored]
    else:
        contacts = migrate_legacy_contacts(user_id, row)
    return _serialize(row, contacts)


@router.get("")
def get_profile(user=Depends(require_student)):
    result = _profile_with_contacts(user["id"])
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
        elif key == "is_public":
            value = 1 if value else 0
        columns.append(f"{key} = ?")
        values.append(value)
    columns.append("updated_at = datetime('now')")
    execute(
        f"update student_profiles set {', '.join(columns)} where user_id = ?",
        [*values, user["id"]],
    )
    log_activity(user["id"], "update", "Memperbarui profil.", "student_profiles", user["id"])
    return _profile_with_contacts(user["id"])


# ---------- Kontak pribadi (LinkedIn, Instagram, WhatsApp, dll.) ----------


def _owned_contact(contact_id: int, user_id: int) -> dict:
    row = query_one(
        "select * from profile_contacts where id = ? and user_id = ?",
        (contact_id, user_id),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Kontak tidak ditemukan.")
    return row


@router.get("/contacts")
def list_contacts(user=Depends(require_student)):
    profile = _profile(user["id"])
    return contacts_for(user["id"], profile)


@router.post("/contacts", status_code=201)
def create_contact(data: ContactIn, user=Depends(require_student)):
    row = query_one(
        "select coalesce(max(sort_order), -1) + 1 as next_order from profile_contacts where user_id = ?",
        (user["id"],),
    )
    contact_id = insert(
        "insert into profile_contacts (user_id, platform, label, value, sort_order)"
        " values (?, ?, ?, ?, ?)",
        (user["id"], data.platform, data.label, data.value, (row or {}).get("next_order") or 0),
    )
    log_activity(user["id"], "create", f"Menambahkan kontak {data.platform}.", "profile_contacts", contact_id)
    return serialize_contact(_owned_contact(contact_id, user["id"]))


@router.put("/contacts/{contact_id}")
def update_contact(contact_id: int, data: ContactUpdate, user=Depends(require_student)):
    _owned_contact(contact_id, user["id"])
    payload = data.model_dump(exclude_unset=True)
    if not payload:
        raise HTTPException(status_code=422, detail="Tidak ada data yang diubah.")
    columns = [f"{key} = ?" for key in payload]
    execute(
        f"update profile_contacts set {', '.join(columns)}, updated_at = datetime('now')"
        " where id = ? and user_id = ?",
        [*payload.values(), contact_id, user["id"]],
    )
    log_activity(user["id"], "update", "Memperbarui kontak.", "profile_contacts", contact_id)
    return serialize_contact(_owned_contact(contact_id, user["id"]))


@router.delete("/contacts/{contact_id}")
def delete_contact(contact_id: int, user=Depends(require_student)):
    row = _owned_contact(contact_id, user["id"])
    execute(
        "delete from profile_contacts where id = ? and user_id = ?",
        (contact_id, user["id"]),
    )
    log_activity(user["id"], "delete", f"Menghapus kontak {row.get('platform')}.", "profile_contacts", contact_id)
    return {"message": "Kontak dihapus."}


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
