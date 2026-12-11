"""Kontak pribadi/portofolio mahasiswa: daftar platform dan normalisasi tautan."""
from __future__ import annotations

import re

from ..db import execute, insert, query_all

# Urutan ini juga dipakai frontend saat menampilkan pilihan platform.
PLATFORMS: tuple[str, ...] = (
    "linkedin",
    "instagram",
    "x",
    "youtube",
    "tiktok",
    "github",
    "facebook",
    "threads",
    "telegram",
    "whatsapp",
    "website",
    "other",
)

URL_PREFIXES = {
    "linkedin": "https://www.linkedin.com/in/",
    "github": "https://github.com/",
    "instagram": "https://instagram.com/",
    "x": "https://x.com/",
    "youtube": "https://youtube.com/@",
    "tiktok": "https://tiktok.com/@",
    "facebook": "https://facebook.com/",
    "threads": "https://www.threads.net/@",
    "telegram": "https://t.me/",
}

LEGACY_FIELDS = {
    "linkedin_url": "linkedin",
    "github_url": "github",
    "website_url": "website",
    "instagram_url": "instagram",
}


def contact_url(platform: str, raw_value: str) -> str:
    value = (raw_value or "").strip()
    if not value:
        return ""
    if value.lower().startswith(("http://", "https://")):
        return value
    if platform == "whatsapp":
        digits = re.sub(r"\D", "", value)
        if digits.startswith("0"):
            digits = "62" + digits[1:]
        return f"https://wa.me/{digits}" if digits else ""
    handle = value.lstrip("@").strip("/").replace(" ", "")
    if platform in URL_PREFIXES:
        return URL_PREFIXES[platform] + handle
    if platform in {"website", "other"}:
        return "https://" + handle if handle else ""
    return value


def serialize_contact(row: dict) -> dict:
    return {
        "id": row.get("id"),
        "platform": row.get("platform"),
        "label": row.get("label"),
        "value": row.get("value"),
        "url": contact_url(row.get("platform", ""), row.get("value", "")),
    }


def legacy_contacts(profile: dict) -> list[dict]:
    """Kontak virtual dari kolom URL lama, dipakai sebelum migrasi berjalan."""
    rows = []
    for field, platform in LEGACY_FIELDS.items():
        value = profile.get(field)
        if value:
            rows.append({"id": None, "platform": platform, "label": None, "value": value})
    return [serialize_contact(row) for row in rows]


def contacts_for(user_id: int, profile: dict) -> list[dict]:
    rows = query_all(
        "select * from profile_contacts where user_id = ? order by sort_order, id",
        (user_id,),
    )
    if rows:
        return [serialize_contact(row) for row in rows]
    return legacy_contacts(profile)


def migrate_legacy_contacts(user_id: int, profile: dict) -> list[dict]:
    """Salin tautan lama ke tabel kontak sekali, lalu kosongkan kolom lamanya.

    Kolom legacy dikosongkan agar kontak yang sengaja dihapus user tidak
    muncul kembali pada permintaan berikutnya.
    """
    rows = []
    for field, platform in LEGACY_FIELDS.items():
        value = profile.get(field)
        if value:
            rows.append((platform, value))
    if not rows:
        return []
    for order, (platform, value) in enumerate(rows):
        insert(
            "insert into profile_contacts (user_id, platform, value, sort_order)"
            " values (?, ?, ?, ?)",
            (user_id, platform, value, order),
        )
    execute(
        "update student_profiles set linkedin_url = null, github_url = null,"
        " website_url = null, instagram_url = null where user_id = ?",
        (user_id,),
    )
    return contacts_for(user_id, profile)
