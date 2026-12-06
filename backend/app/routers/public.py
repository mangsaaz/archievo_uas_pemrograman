"""Endpoint publik: portofolio mahasiswa (hanya data terverifikasi), QR code, daftar portofolio."""
from __future__ import annotations

import io
import json

import qrcode
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from ..db import query_all, query_one
from ..security import current_user
from ..services.helpers import paginate

router = APIRouter(prefix="/api", tags=["Portofolio Publik"])


def _public_profile(identifier: str) -> dict:
    profile = query_one(
        """select p.*, u.name, u.email from student_profiles p
           join users u on u.id = p.user_id
           where (p.slug = ? or p.nim = ?) and p.is_public = 1""",
        (identifier, identifier),
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Portofolio tidak ditemukan.")
    return profile


def _parse_list(raw: str | None) -> list[str]:
    try:
        return json.loads(raw) if raw else []
    except json.JSONDecodeError:
        return []


@router.get("/portfolio/{identifier}")
def public_portfolio(identifier: str):
    profile = _public_profile(identifier)
    user_id = profile["user_id"]
    achievements = query_all(
        "select id,title,description,category,competition_level,organizer,achievement_date,"
        "year,rank,location from achievements where user_id=? and verification_status='verified'"
        " order by achievement_date desc, id desc",
        (user_id,),
    )
    organizations = query_all(
        "select id,organization_name,position,start_date,end_date,description from organizations"
        " where user_id=? and verification_status='verified' order by start_date desc",
        (user_id,),
    )
    trainings = query_all(
        "select id,title,type,organizer,event_date,duration,description from trainings"
        " where user_id=? and verification_status='verified' order by event_date desc",
        (user_id,),
    )

    result = {
        "name": profile["full_name"],
        "slug": profile["slug"],
        "nim": profile["nim"],
        "study_program": profile["study_program"],
        "faculty": profile["faculty"],
        "generation": profile["generation"],
        "photo": profile["photo"],
        "bio": profile["bio"],
        "motto": profile["motto"],
        "skills": _parse_list(profile["skills"]),
        "languages": _parse_list(profile["languages"]),
        "links": {
            "linkedin": profile["linkedin_url"],
            "github": profile["github_url"],
            "website": profile["website_url"],
            "instagram": profile["instagram_url"],
        },
        "contact": {
            "email": profile["email"],
            "phone": profile["phone"] if profile["show_contact"] else None,
            "address": profile["address"] if profile["show_contact"] else None,
        },
        "stats": {
            "achievements": len(achievements),
            "organizations": len(organizations),
            "trainings": len(trainings),
        },
        "achievements": achievements,
        "organizations": organizations,
        "trainings": trainings,
    }
    return result


@router.get("/portfolio")
def list_public_portfolios(
    page: int = Query(1, ge=1),
    per_page: int = Query(12, ge=1, le=50),
    search: str | None = None,
):
    conditions = ["p.is_public = 1"]
    params: list[object] = []
    if search:
        conditions.append("(p.full_name like ? or p.nim like ? or p.study_program like ?)")
        params.extend([f"%{search}%"] * 3)
    where = " where " + " and ".join(conditions)
    return paginate(
        "select p.full_name, p.slug, p.nim, p.study_program, p.photo, p.bio,"
        " (select count(*) from achievements a where a.user_id=p.user_id and a.verification_status='verified')"
        " as verified_achievements"
        f" from student_profiles p{where} order by p.full_name",
        f"select count(*) as total from student_profiles p{where}",
        params, page, per_page,
    )


@router.get("/portfolio/{identifier}/qr")
def portfolio_qr(identifier: str, base_url: str = Query("http://localhost:8000", max_length=300)):
    profile = _public_profile(identifier)
    target = f"{base_url.rstrip('/')}/portfolio/{profile['slug']}"
    img = qrcode.make(target)
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="image/png",
        headers={"Content-Disposition": f'inline; filename="qr-{profile["slug"]}.png"'},
    )


@router.get("/dashboard/student")
def student_dashboard(user=Depends(current_user)):
    if user["role"] != "student":
        raise HTTPException(status_code=403, detail="Endpoint ini untuk mahasiswa.")
    counts = query_one(
        """select
             (select count(*) from achievements where user_id=?) as achievements,
             (select count(*) from achievements where user_id=? and verification_status='verified') as verified,
             (select count(*) from achievements where user_id=? and verification_status='pending') as pending,
             (select count(*) from achievements where user_id=? and verification_status='rejected') as rejected,
             (select count(*) from organizations where user_id=?) as organizations,
             (select count(*) from trainings where user_id=?) as trainings,
             (select count(*) from notifications where user_id=? and is_read=0) as unread""",
        (user["id"],) * 7,
    )
    latest = query_all(
        "select id,title,verification_status,creation_alias from (select id,title,"
        "verification_status, created_at as creation_alias from achievements where user_id=?)"
        " order by creation_alias desc limit 5",
        (user["id"],),
    )
    return {"counters": counts, "latest_achievements": latest}
