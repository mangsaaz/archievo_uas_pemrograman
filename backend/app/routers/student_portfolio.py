"""Portofolio publik untuk mahasiswa: daftar, favorit, dan penandaan favorit."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import execute, query_all, query_one
from ..security import require_student_or_admin
from ..services.helpers import log_activity, paginate

router = APIRouter(prefix="/api/student-portfolio", tags=["Portofolio Mahasiswa"])

# Kolom kartu portofolio yang dipakai halaman mahasiswa.
PROFILE_COLUMNS = (
    "p.user_id, p.full_name, p.slug, p.nim, p.study_program, p.faculty, p.generation,"
    " p.photo, p.bio, p.skills,"
    " (select count(*) from achievements a"
    "  where a.user_id = p.user_id and a.verification_status = 'verified') as verified_achievements,"
    " (select count(*) from organizations o"
    "  where o.user_id = p.user_id and o.verification_status = 'verified') as verified_organizations,"
    " (select count(*) from trainings t"
    "  where t.user_id = p.user_id and t.verification_status = 'verified') as verified_trainings"
)


def _favorite_ids(user_id: int) -> set[int]:
    return {
        row["target_user_id"]
        for row in query_all(
            "select target_user_id from portfolio_favorites where user_id=?", (user_id,)
        )
    }


def _decode_profile_fields(rows: list[dict]) -> list[dict]:
    for row in rows:
        raw = row.get("skills")
        try:
            row["skills"] = json.loads(raw) if raw else []
        except (TypeError, json.JSONDecodeError):
            row["skills"] = []
        if not isinstance(row["skills"], list):
            row["skills"] = []
    return rows


def _mark_favorites(rows: list[dict], user_id: int) -> list[dict]:
    favorite_ids = _favorite_ids(user_id)
    for row in rows:
        row["is_favorite"] = row["user_id"] in favorite_ids
    return rows


@router.get("")
def list_portfolios(
    page: int = Query(1, ge=1),
    per_page: int = Query(9, ge=1, le=50),
    search: str | None = None,
    user=Depends(require_student_or_admin),
):
    conditions = ["p.is_public = 1", "p.user_id <> ?"]
    params: list[object] = [user["id"]]
    if search and search.strip():
        term = f"%{search.strip()}%"
        conditions.append("(p.full_name like ? or p.nim like ? or p.study_program like ?)")
        params.extend([term, term, term])
    where = " where " + " and ".join(conditions)
    result = paginate(
        f"select {PROFILE_COLUMNS} from student_profiles p{where} order by p.full_name",
        f"select count(*) as total from student_profiles p{where}",
        params, page, per_page,
    )
    result["items"] = _mark_favorites(_decode_profile_fields(result["items"]), user["id"])
    return result


@router.get("/favorites")
def list_favorites(
    page: int = Query(1, ge=1),
    per_page: int = Query(9, ge=1, le=50),
    user=Depends(require_student_or_admin),
):
    base = (
        f"select {PROFILE_COLUMNS}, f.created_at as favorited_at"
        " from portfolio_favorites f"
        " join student_profiles p on p.user_id = f.target_user_id"
        " where f.user_id = ? and p.is_public = 1"
        " order by f.created_at desc, f.id desc"
    )
    count = (
        "select count(*) as total from portfolio_favorites f"
        " join student_profiles p on p.user_id = f.target_user_id"
        " where f.user_id = ? and p.is_public = 1"
    )
    result = paginate(base, count, [user["id"]], page, per_page)
    for row in _decode_profile_fields(result["items"]):
        row["is_favorite"] = True
    return result


@router.post("/favorites/{target_user_id}", status_code=201)
def add_favorite(target_user_id: int, user=Depends(require_student_or_admin)):
    if target_user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Tidak dapat menandai portofolio sendiri.")
    target = query_one(
        "select p.user_id, p.full_name from student_profiles p"
        " where p.user_id = ? and p.is_public = 1",
        (target_user_id,),
    )
    if not target:
        raise HTTPException(status_code=404, detail="Portofolio tidak ditemukan atau tidak publik.")
    existing = query_one(
        "select id from portfolio_favorites where user_id=? and target_user_id=?",
        (user["id"], target_user_id),
    )
    if not existing:
        execute(
            "insert into portfolio_favorites (user_id, target_user_id) values (?, ?)",
            (user["id"], target_user_id),
        )
        log_activity(
            user["id"], "favorite_added",
            f"Menambahkan portofolio {target['full_name']} ke favorit.",
            "portfolio_favorites", target_user_id,
        )
    return {"favorited": True, "user_id": target_user_id}


@router.delete("/favorites/{target_user_id}", status_code=204)
def remove_favorite(target_user_id: int, user=Depends(require_student_or_admin)):
    existing = query_one(
        "select id from portfolio_favorites where user_id=? and target_user_id=?",
        (user["id"], target_user_id),
    )
    if existing:
        execute(
            "delete from portfolio_favorites where user_id=? and target_user_id=?",
            (user["id"], target_user_id),
        )
        target = query_one("select full_name from student_profiles where user_id=?", (target_user_id,))
        log_activity(
            user["id"], "favorite_removed",
            f"Menghapus portofolio {(target or {}).get('full_name', 'mahasiswa')} dari favorit.",
            "portfolio_favorites", target_user_id,
        )
    return None
