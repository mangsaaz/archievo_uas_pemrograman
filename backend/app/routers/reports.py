"""Laporan admin dengan filter tahun/status, pagination, CRUD, dan unduhan CSV."""
from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook

from ..db import execute, insert, query_all, query_one
from ..schemas import AdminAchievementIn, AdminOrganizationIn, AdminTrainingIn
from ..security import require_admin
from ..services.documentation import delete_documentation
from ..services.helpers import log_activity, notify, paginate
from ..services.uploads import delete_upload

router = APIRouter(prefix="/api/admin/reports", tags=["Laporan"])

STATUSES = {"pending", "verified", "rejected"}


@router.get("/submissions")
def submission_report(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    search: str | None = None,
    kind: str | None = None,
    category: str | None = None,
    training_type: str | None = None,
    study_program: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    admin=Depends(require_admin),
):
    """Laporan gabungan semua pengajuan dan status verifikasinya."""
    if status and status not in STATUSES:
        raise HTTPException(status_code=422, detail="Status tidak valid.")
    if kind not in {None, "achievement", "organization", "training"}:
        raise HTTPException(status_code=422, detail="Jenis data tidak valid.")
    term = f"%{search}%" if search else None
    sources = [
        ("achievement", "achievements", "title", "year"),
        ("organization", "organizations", "organization_name", "null"),
        ("training", "trainings", "title", "cast(strftime('%Y', event_date) as integer)"),
    ]
    if kind:
        sources = [source for source in sources if source[0] == kind]
    parts: list[str] = []
    params: list[object] = []
    for kind, table, title_col, year_col in sources:
        conditions = []
        if status:
            conditions.append("verification_status=?")
            params.append(status)
        if year is not None and table != "organizations":
            conditions.append(f"{year_col}=?")
            params.append(year)
        if category and table == "achievements":
            conditions.append("category=?")
            params.append(category)
        if training_type and table == "trainings":
            conditions.append("type=?")
            params.append(training_type)
        if start_date or end_date:
            date_col = "achievement_date" if table == "achievements" else ("start_date" if table == "organizations" else "event_date")
            if start_date:
                conditions.append(f"{date_col} >= ?")
                params.append(start_date)
            if end_date:
                end_col = "end_date" if table == "organizations" else date_col
                conditions.append(f"{end_col} <= ?")
                params.append(end_date)
        if study_program:
            conditions.append("user_id in (select user_id from student_profiles where study_program=?)")
            params.append(study_program)
        if term:
            extra = "organization_name" if table == "organizations" else "title"
            conditions.append(f"({extra} like ? or description like ? or user_id in (select id from users where name like ?))")
            params.extend([term, term, term])
        where = " where " + " and ".join(conditions) if conditions else ""
        if table == "achievements":
            detail_columns = (
                "category, competition_level, organizer, achievement_date as event_date, "
                "rank, location, null as position, null as start_date, null as end_date, "
                "null as activity_type, null as duration"
            )
        elif table == "organizations":
            detail_columns = (
                "null as category, null as competition_level, null as organizer, null as event_date, "
                "null as rank, null as location, position, start_date, end_date, "
                "null as activity_type, null as duration"
            )
        else:
            detail_columns = (
                "null as category, null as competition_level, organizer, event_date, "
                "null as rank, null as location, null as position, null as start_date, "
                "null as end_date, type as activity_type, duration"
            )
        parts.append(
            f"select '{kind}' as kind,id,user_id,{title_col} as title,{year_col} as year,"
            f"{detail_columns},verification_status,rejection_reason,verified_at,created_at from {table}{where}"
        )
    union = " union all ".join(parts)
    total = int((query_one(f"select count(*) as total from ({union})", params) or {}).get("total") or 0)
    rows = query_all(
        f"select s.*,u.name as student_name,p.nim,p.study_program,p.photo from ({union}) s "
        "join users u on u.id=s.user_id left join student_profiles p on p.user_id=u.id "
        "order by s.created_at desc limit ? offset ?",
        [*params, per_page, (page - 1) * per_page],
    )
    for row in rows:
        if row["kind"] == "achievement":
            row["documents"] = query_all(
                "select id,file_name,file_type,file_size,document_type from achievement_documents where achievement_id=?",
                (row["id"],),
            )
        else:
            table = "organizations" if row["kind"] == "organization" else "trainings"
            field = "document_file" if table == "organizations" else "certificate_file"
            source = query_one(f"select {field} as path from {table} where id=?", (row["id"],))
            path = source and source.get("path")
            row["documents"] = [{"id": row["id"], "file_name": path.split("/")[-1]}] if path else []
    pages = (total + per_page - 1) // per_page
    return {"items": rows, "meta": {"page": page, "per_page": per_page, "total": total,
            "pages": pages, "has_prev": page > 1, "has_next": page < pages}}


@router.get("/submissions.xlsx")
def export_submissions_xlsx(
    year: int | None = Query(None, ge=1900, le=2100),
    status: str | None = None,
    search: str | None = None,
    kind: str | None = None,
    category: str | None = None,
    training_type: str | None = None,
    study_program: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    admin=Depends(require_admin),
):
    report = submission_report(1, 10000, year, status, search, kind, category, training_type, study_program, start_date, end_date, admin)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Laporan Pengajuan"
    headers = ["Pengajuan", "Mahasiswa", "NIM", "Program Studi", "Jenis", "Tahun", "Status", "Waktu Verifikasi"]
    sheet.append(headers)
    for row in report["items"]:
        sheet.append([row.get("title"), row.get("student_name"), row.get("nim"), row.get("study_program"),
                      {"achievement": "Prestasi", "organization": "Organisasi", "training": "Pelatihan & Seminar"}.get(row.get("kind"), row.get("kind")),
                      row.get("year"), row.get("verification_status"), row.get("verified_at")])
    for cell in sheet[1]:
        cell.font = cell.font.copy(bold=True)
    sheet.freeze_panes = "A2"
    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": 'attachment; filename="archievo-laporan.xlsx"'})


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


@router.post("/organizations", status_code=201)
def create_organization(data: AdminOrganizationIn, admin=Depends(require_admin)):
    if not data.user_id or not query_one("select id from users where id=? and role='student'", (data.user_id,)):
        raise HTTPException(status_code=422, detail="Mahasiswa wajib dipilih.")
    status = data.verification_status or "pending"
    record_id = insert("""insert into organizations (user_id,organization_name,position,start_date,end_date,description,verification_status) values (?,?,?,?,?,?,?)""",
                       (data.user_id, data.organization_name, data.position, data.start_date.isoformat() if data.start_date else None, data.end_date.isoformat() if data.end_date else None, data.description, status))
    log_activity(admin["id"], "create", f"Menambah organisasi: {data.organization_name}", "organizations", record_id)
    return query_one("select * from organizations where id=?", (record_id,))


@router.put("/organizations/{record_id}")
def update_organization(record_id: int, data: AdminOrganizationIn, admin=Depends(require_admin)):
    if not query_one("select id from organizations where id=?", (record_id,)):
        raise HTTPException(status_code=404, detail="Organisasi tidak ditemukan.")
    execute("""update organizations set organization_name=?,position=?,start_date=?,end_date=?,description=?,verification_status=?,updated_at=datetime('now') where id=?""",
            (data.organization_name, data.position, data.start_date.isoformat() if data.start_date else None, data.end_date.isoformat() if data.end_date else None, data.description, data.verification_status or "pending", record_id))
    log_activity(admin["id"], "update", f"Memperbarui organisasi #{record_id}", "organizations", record_id)
    return query_one("select * from organizations where id=?", (record_id,))


@router.delete("/organizations/{record_id}", status_code=204)
def delete_organization(record_id: int, admin=Depends(require_admin)):
    if not query_one("select id from organizations where id=?", (record_id,)):
        raise HTTPException(status_code=404, detail="Organisasi tidak ditemukan.")
    delete_documentation("organization", record_id)
    execute("delete from organizations where id=?", (record_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus organisasi #{record_id}", "organizations", record_id)


@router.post("/trainings", status_code=201)
def create_training(data: AdminTrainingIn, admin=Depends(require_admin)):
    if not data.user_id or not query_one("select id from users where id=? and role='student'", (data.user_id,)):
        raise HTTPException(status_code=422, detail="Mahasiswa wajib dipilih.")
    status = data.verification_status or "pending"
    record_id = insert("""insert into trainings (user_id,title,type,organizer,event_date,duration,description,verification_status) values (?,?,?,?,?,?,?,?)""",
                       (data.user_id, data.title, data.type, data.organizer, data.event_date.isoformat() if data.event_date else None, data.duration, data.description, status))
    log_activity(admin["id"], "create", f"Menambah pelatihan: {data.title}", "trainings", record_id)
    return query_one("select * from trainings where id=?", (record_id,))


@router.put("/trainings/{record_id}")
def update_training(record_id: int, data: AdminTrainingIn, admin=Depends(require_admin)):
    if not query_one("select id from trainings where id=?", (record_id,)):
        raise HTTPException(status_code=404, detail="Pelatihan tidak ditemukan.")
    execute("""update trainings set title=?,type=?,organizer=?,event_date=?,duration=?,description=?,verification_status=?,updated_at=datetime('now') where id=?""",
            (data.title, data.type, data.organizer, data.event_date.isoformat() if data.event_date else None, data.duration, data.description, data.verification_status or "pending", record_id))
    log_activity(admin["id"], "update", f"Memperbarui pelatihan #{record_id}", "trainings", record_id)
    return query_one("select * from trainings where id=?", (record_id,))


@router.delete("/trainings/{record_id}", status_code=204)
def delete_training(record_id: int, admin=Depends(require_admin)):
    if not query_one("select id from trainings where id=?", (record_id,)):
        raise HTTPException(status_code=404, detail="Pelatihan tidak ditemukan.")
    delete_documentation("training", record_id)
    execute("delete from trainings where id=?", (record_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus pelatihan #{record_id}", "trainings", record_id)


@router.delete("/achievements/{achievement_id}", status_code=204)
def delete_achievement(achievement_id: int, admin=Depends(require_admin)):
    if not query_one("select id from achievements where id=?", (achievement_id,)):
        raise HTTPException(status_code=404, detail="Prestasi tidak ditemukan.")
    for doc in query_all(
        "select file_path from achievement_documents where achievement_id=?", (achievement_id,)
    ):
        delete_upload(doc["file_path"])
    delete_documentation("achievement", achievement_id)
    execute("delete from achievements where id=?", (achievement_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus prestasi #{achievement_id}", "achievements", achievement_id)
    return None
