"""Laporan admin dengan filter tahun/status, pagination, CRUD, dan unduhan CSV."""
from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from ..db import execute, insert, query_all, query_one
from ..schemas import AdminAchievementIn
from ..security import require_admin
from ..services.helpers import log_activity, notify, paginate
from ..services.uploads import delete_upload

router = APIRouter(prefix="/api/admin/reports", tags=["Laporan"])

STATUSES = {"pending", "verified", "rejected"}


def _filters(year: int | None, status: str | None, search: str | None) -> tuple[str, list[object]]:
    """Bangun klausa WHERE yang aman dipakai baik oleh query list maupun count."""
    clauses: list[str] = []
    params: list[object] = []
    if year:
        clauses.append("a.year = ?")
        params.append(year)
    if status:
        clauses.append("a.verification_status = ?")
        params.append(status)
    if search:
        # Semua kolom di bawah ada di tabel achievements, jadi aman untuk count query.
        clauses.append("(a.title like ? or a.organizer like ? or a.rank like ?)")
        params.extend([f"%{search}%"] * 3)
    where = " where " + " and ".join(clauses) if clauses else ""
    return where, params


def _detail(achievement_id: int) -> dict:
    row = query_one(
        "select a.*, u.name as student_name, p.nim from achievements a"
        " join users u on u.id=a.user_id left join student_profiles p on p.user_id=u.id"
        " where a.id=?",
        (achievement_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Prestasi tidak ditemukan.")
    return row


@router.get("/achievements")
def achievement_report(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    search: str | None = None,
    admin=Depends(require_admin),
):
    if status and status not in STATUSES:
        raise HTTPException(status_code=422, detail="Status tidak valid.")
    where, params = _filters(year, status, search)
    return paginate(
        "select a.id,a.user_id,a.title,a.description,a.category,a.competition_level,a.organizer,"
        "a.achievement_date,a.year,a.rank,a.location,a.verification_status,a.rejection_reason,"
        "a.verified_at,u.name as student_name,p.nim from achievements a join users u on u.id=a.user_id"
        " left join student_profiles p on p.user_id=u.id"
        f"{where} order by a.year desc,a.achievement_date desc,a.id desc",
        "select count(*) as total from achievements a" + where,
        params, page, per_page,
    )


@router.get("/achievements.csv")
def export_achievements_csv(
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    search: str | None = None,
    admin=Depends(require_admin),
):
    if status and status not in STATUSES:
        raise HTTPException(status_code=422, detail="Status tidak valid.")
    where, params = _filters(year, status, search)
    rows = query_all(
        "select a.title,a.category,a.competition_level,a.organizer,a.achievement_date,a.year,a.rank,"
        "a.verification_status,u.name as student_name,p.nim from achievements a"
        " join users u on u.id=a.user_id left join student_profiles p on p.user_id=u.id"
        f"{where} order by a.year desc,a.achievement_date desc",
        params,
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Prestasi", "Kategori", "Tingkat", "Penyelenggara", "Tanggal", "Tahun", "Peringkat", "Status", "Mahasiswa", "NIM"])
    for row in rows:
        writer.writerow([
            row["title"], row["category"], row["competition_level"], row["organizer"],
            row["achievement_date"], row["year"], row["rank"], row["verification_status"],
            row["student_name"], row["nim"],
        ])
    content = "\ufeff" + output.getvalue()
    return StreamingResponse(
        iter([content]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="archievo-achievements.csv"'},
    )


@router.get("/achievements/{achievement_id}")
def detail_achievement(achievement_id: int, admin=Depends(require_admin)):
    return _detail(achievement_id)


@router.post("/achievements", status_code=201)
def create_achievement(data: AdminAchievementIn, admin=Depends(require_admin)):
    if not data.user_id:
        raise HTTPException(status_code=422, detail="Mahasiswa wajib dipilih.")
    if not query_one("select id from users where id=? and role='student'", (data.user_id,)):
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan.")
    status = data.verification_status or "pending"
    achievement_id = insert(
        """insert into achievements
           (user_id, title, description, category, competition_level, organizer,
            achievement_date, year, rank, location, verification_status, submitted_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))""",
        (
            data.user_id, data.title, data.description, data.category, data.competition_level,
            data.organizer, data.achievement_date.isoformat() if data.achievement_date else None,
            data.year, data.rank, data.location, status,
        ),
    )
    if status == "verified":
        execute(
            "update achievements set verified_by=?, verified_at=datetime('now') where id=?",
            (admin["id"], achievement_id),
        )
    log_activity(admin["id"], "create", f"Menambah prestasi: {data.title}", "achievements", achievement_id)
    if status != "pending":
        notify(
            data.user_id,
            "Laporan prestasi",
            f'Prestasi "{data.title}" telah ditambahkan admin dengan status {status}.',
        )
    return _detail(achievement_id)


@router.put("/achievements/{achievement_id}")
def update_achievement(achievement_id: int, data: AdminAchievementIn, admin=Depends(require_admin)):
    row = query_one("select * from achievements where id=?", (achievement_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Prestasi tidak ditemukan.")
    status = data.verification_status or row["verification_status"]
    execute(
        """update achievements set title=?, description=?, category=?, competition_level=?,
           organizer=?, achievement_date=?, year=?, rank=?, location=?, verification_status=?,
           updated_at=datetime('now') where id=?""",
        (
            data.title, data.description, data.category, data.competition_level, data.organizer,
            data.achievement_date.isoformat() if data.achievement_date else None, data.year,
            data.rank, data.location, status, achievement_id,
        ),
    )
    if status == "verified":
        execute(
            "update achievements set verified_by=?, verified_at=datetime('now'), rejection_reason=null where id=?",
            (admin["id"], achievement_id),
        )
    elif status == "pending":
        execute(
            "update achievements set verified_by=null, verified_at=null, rejection_reason=null where id=?",
            (achievement_id,),
        )
    log_activity(admin["id"], "update", f"Memperbarui prestasi #{achievement_id}", "achievements", achievement_id)
    return _detail(achievement_id)


@router.delete("/achievements/{achievement_id}", status_code=204)
def delete_achievement(achievement_id: int, admin=Depends(require_admin)):
    if not query_one("select id from achievements where id=?", (achievement_id,)):
        raise HTTPException(status_code=404, detail="Prestasi tidak ditemukan.")
    for doc in query_all(
        "select file_path from achievement_documents where achievement_id=?", (achievement_id,)
    ):
        delete_upload(doc["file_path"])
    execute("delete from achievements where id=?", (achievement_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus prestasi #{achievement_id}", "achievements", achievement_id)
    return None
