"""Helper bersama: slug, pagination, filter, notifikasi, activity log."""
from __future__ import annotations


from fastapi import HTTPException
from typing import Any, Iterable
import json
import re
import unicodedata

from ..db import execute, insert, query_all, query_one, TursoError


def slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", normalized).strip("-").lower()
    return slug or "mahasiswa"


def unique_slug(base: str) -> str:
    slug = slugify(base)
    candidate = slug
    counter = 1
    while query_one("select 1 as x from student_profiles where slug = ?", (candidate,)):
        counter += 1
        candidate = f"{slug}-{counter}"
    return candidate


def now() -> str:
    return "datetime('now')"


def paginate(
    base_sql: str,
    count_sql: str,
    params: list[Any],
    page: int,
    per_page: int,
) -> dict[str, Any]:
    page = max(page, 1)
    per_page = min(max(per_page, 1), 100)
    total = int((query_one(count_sql, params) or {}).get("total") or 0)
    offset = (page - 1) * per_page
    rows = query_all(f"{base_sql} limit ? offset ?", [*params, per_page, offset])
    pages = (total + per_page - 1) // per_page
    return {
        "items": rows,
        "meta": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": pages,
            "has_next": page < pages,
            "has_prev": page > 1,
        },
    }


def notify(user_id: int, title: str, message: str, kind: str = "verification") -> None:
    insert(
        "insert into notifications (user_id, title, message, type, is_read, created_at)"
        " values (?, ?, ?, ?, 0, datetime('now'))",
        (user_id, title, message, kind),
    )


def log_activity(
    user_id: int | None,
    action: str,
    description: str,
    table_name: str | None = None,
    record_id: int | None = None,
    role: str | None = None,
    before_data: Any = None,
    after_data: Any = None,
    changed_fields: list[str] | None = None,
) -> int | None:
    if role is None and user_id is not None:
        row = query_one("select role from users where id=?", (user_id,))
        role = (row or {}).get("role")
    if changed_fields is None and isinstance(before_data, dict) and isinstance(after_data, dict):
        changed_fields = sorted(key for key in set(before_data) | set(after_data)
                               if before_data.get(key) != after_data.get(key))
    before_json = json.dumps(before_data, ensure_ascii=False, default=str) if before_data is not None else None
    after_json = json.dumps(after_data, ensure_ascii=False, default=str) if after_data is not None else None
    changed_json = json.dumps(changed_fields, ensure_ascii=False) if changed_fields is not None else None
    try:
        return insert(
            "insert into activity_logs (user_id, action, description, table_name, record_id, role, before_data, after_data, changed_fields, created_at)"
            " values (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))",
            (user_id, action, description, table_name, record_id, role, before_json, after_json, changed_json),
        )
    except TursoError:
        # Kompatibilitas database lama: aktivitas inti tetap tercatat meski migrasi audit belum aktif.
        return insert(
            "insert into activity_logs (user_id, action, description, table_name, record_id, created_at)"
            " values (?, ?, ?, ?, ?, datetime('now'))",
            (user_id, action, description, table_name, record_id),
        )


STATUSES = {"pending", "verified", "rejected"}


def validate_status(status: str) -> str:
    if status not in STATUSES:
        raise HTTPException(status_code=422, detail="Status verifikasi tidak valid.")
    return status


def build_filters(
    alias: str,
    search: str | None,
    search_columns: Iterable[str],
    category: str | None = None,
    year: int | None = None,
    status: str | None = None,
    level: str | None = None,
    kind: str | None = None,
) -> tuple[str, list[Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if search:
        parts = [f"{alias}.{col} like ?" for col in search_columns]
        clauses.append("(" + " or ".join(parts) + ")")
        params.extend([f"%{search}%"] * len(parts))
    if category:
        clauses.append(f"{alias}.category = ?")
        params.append(category)
    if year:
        clauses.append(f"{alias}.year = ?")
        params.append(year)
    if status:
        clauses.append(f"{alias}.verification_status = ?")
        params.append(validate_status(status))
    if level:
        clauses.append(f"{alias}.competition_level = ?")
        params.append(level)
    if kind:
        clauses.append(f"{alias}.type = ?")
        params.append(kind)
    where = (" where " + " and ".join(clauses)) if clauses else ""
    return where, params


def count_unread(user_id: int) -> int:
    row = query_one(
        "select count(*) as total from notifications where user_id = ? and is_read = 0",
        (user_id,),
    )
    return int((row or {}).get("total") or 0)


def touch(table: str, record_id: int) -> None:
    execute(f"update {table} set updated_at = datetime('now') where id = ?", (record_id,))
