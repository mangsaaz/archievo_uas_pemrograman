"""Laporan admin dengan filter tahun/status, pagination, dan unduhan CSV."""
from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from ..db import query_all, query_one
from ..security import require_admin
from ..services.helpers import paginate

router = APIRouter(prefix="/api/admin/reports", tags=["Laporan"])


@router.get("/achievements")
def achievement_report(
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    admin=Depends(require_admin),
):
    if status and status not in {"pending", "verified", "rejected"}:
        raise HTTPException(status_code=422, detail="Status tidak valid.")
    clauses: list[str] = []
    params: list[object] = []
    if year:
        clauses.append("a.year = ?")
        params.append(year)
    if status:
        clauses.append("a.verification_status = ?")
        params.append(status)
    where = " where " + " and ".join(clauses) if clauses else ""
    return paginate(
        "select a.id,a.title,a.category,a.competition_level,a.organizer,a.achievement_date,"
        "a.year,a.rank,a.location,a.verification_status,a.rejection_reason,a.verified_at,"
        "u.name as student_name,p.nim from achievements a join users u on u.id=a.user_id"
        " left join student_profiles p on p.user_id=u.id"
        f"{where} order by a.year desc,a.achievement_date desc,a.id desc",
        "select count(*) as total from achievements a" + where,
        params, page, per_page,
    )


@router.get("/achievements.csv")
def export_achievements_csv(
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    admin=Depends(require_admin),
):
    clauses: list[str] = []
    params: list[object] = []
    if year:
        clauses.append("a.year = ?")
        params.append(year)
    if status:
        clauses.append("a.verification_status = ?")
        params.append(status)
    where = " where " + " and ".join(clauses) if clauses else ""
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
