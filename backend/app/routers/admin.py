"""API verifikasi admin, statistik, daftar mahasiswa, dan activity log."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import execute, query_all, query_one
from ..schemas import VerificationIn
from ..security import require_admin
from ..services.helpers import log_activity, notify, paginate

router = APIRouter(prefix="/api/admin", tags=["Admin"])
TABLES = {"achievements", "organizations", "trainings"}
TABLE_NAMES = {"achievement": "achievements", "organization": "organizations", "training": "trainings"}


def _type(kind: str) -> str:
    table = TABLE_NAMES.get(kind)
    if table not in TABLES:
        raise HTTPException(status_code=404, detail="Jenis pengajuan tidak dikenal.")
    return table


@router.get("/submissions")
def submissions(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    status: str | None = None,
    kind: str | None = None,
    search: str | None = None,
    admin=Depends(require_admin),
):
    if status and status not in {"pending", "verified", "rejected"}:
        raise HTTPException(status_code=422, detail="Status tidak valid.")
    sources = ["achievements", "organizations", "trainings"]
    if kind:
        sources = [_type(kind)]
    unions = []
    params: list[object] = []
    for table in sources:
        title_col = "title" if table != "organizations" else "organization_name"
        kind_name = table[:-1] if table != "achievements" else "achievement"
        conditions = []
        if status:
            conditions.append("verification_status = ?")
            params.append(status)
        if search:
            conditions.append(f"{title_col} like ?")
            params.append(f"%{search}%")
        where = " where " + " and ".join(conditions) if conditions else ""
        unions.append(
            f"select '{kind_name}' as kind, id, user_id, {title_col} as title,"
            f" verification_status, rejection_reason, verified_by, verified_at, created_at"
            f" from {table}{where}"
        )
    union = " union all ".join(unions)
    total = int((query_one(f"select count(*) as total from ({union})", params) or {}).get("total") or 0)
    offset = (page - 1) * per_page
    rows = query_all(
        f"select s.*, u.name as student_name, p.nim from ({union}) s"
        " join users u on u.id=s.user_id left join student_profiles p on p.user_id=u.id"
        " order by s.created_at desc limit ? offset ?",
        [*params, per_page, offset],
    )
    return {
        "items": rows,
        "meta": {"page": page, "per_page": per_page, "total": total,
                 "pages": (total + per_page - 1) // per_page},
    }


@router.get("/submissions/{kind}/{record_id}")
def detail_submission(kind: str, record_id: int, admin=Depends(require_admin)):
    table = _type(kind)
    row = query_one(
        f"select x.*, u.name as student_name, u.email as student_email, p.nim"
        f" from {table} x join users u on u.id=x.user_id"
        " left join student_profiles p on p.user_id=u.id where x.id=?",
        (record_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan.")
    if table == "achievements":
        row["documents"] = query_all(
            "select id,file_name,file_type,file_size,document_type from achievement_documents"
            " where achievement_id=?", (record_id,)
        )
    else:
        # Organisasi & pelatihan menyimpan satu berkas; samakan bentuknya dengan
        # daftar dokumen prestasi agar modal verifikasi bisa menampilkannya.
        field = "document_file" if table == "organizations" else "certificate_file"
        path = row.get(field)
        row["documents"] = [] if not path else [{
            "id": record_id,
            "file_name": path.split("/")[-1],
            "document_type": "certificate" if table == "trainings" else "other",
            "file_size": None,
        }]
    return row


@router.post("/submissions/{kind}/{record_id}/review")
def review_submission(kind: str, record_id: int, data: VerificationIn, admin=Depends(require_admin)):
    table = _type(kind)
    row = query_one(f"select * from {table} where id=?", (record_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan.")
    execute(
        f"update {table} set verification_status=?, rejection_reason=?, verified_by=?,"
        " verified_at=datetime('now'), updated_at=datetime('now') where id=?",
        (data.status, data.rejection_reason.strip() if data.rejection_reason else None,
         admin["id"], record_id),
    )
    title = "Pengajuan terverifikasi" if data.status == "verified" else "Pengajuan perlu diperbaiki"
    noun = {"achievements": "prestasi", "organizations": "organisasi", "trainings": "pelatihan"}[table]
    message = f"Pengajuan {noun} Anda #{record_id} telah "
    message += "terverifikasi." if data.status == "verified" else f"ditolak. Alasan: {data.rejection_reason.strip()}"
    notify(row["user_id"], title, message)
    log_activity(admin["id"], data.status, f"{data.status.title()} {noun} #{record_id}", table, record_id)
    return query_one(f"select * from {table} where id=?", (record_id,))


@router.delete("/submissions/{kind}/{record_id}", status_code=204)
def admin_delete_submission(kind: str, record_id: int, admin=Depends(require_admin)):
    table = _type(kind)
    row = query_one(f"select * from {table} where id=?", (record_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan.")
    if table == "achievements":
        execute("delete from achievement_documents where achievement_id=?", (record_id,))
    execute(f"delete from {table} where id=?", (record_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus {kind} #{record_id}", table, record_id)
    return None


@router.get("/students")
def list_students(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    study_program: str | None = None,
    admin=Depends(require_admin),
):
    conditions: list[str] = []
    params: list[object] = []
    if search:
        conditions.append("(u.name like ? or u.email like ? or p.nim like ?)")
        params.extend([f"%{search}%"] * 3)
    if study_program:
        conditions.append("p.study_program = ?")
        params.append(study_program)
    where = " where " + " and ".join(conditions) if conditions else ""
    return paginate(
        "select u.id,u.name,u.email,u.created_at,p.nim,p.study_program,p.generation,p.slug"
        f" from users u join student_profiles p on p.user_id=u.id{where} order by u.created_at desc",
        "select count(*) as total from users u join student_profiles p on p.user_id=u.id" + where,
        params, page, per_page,
    )


@router.get("/stats")
def dashboard_stats(admin=Depends(require_admin)):
    def count(sql: str) -> int:
        return int((query_one(sql) or {}).get("total") or 0)
    return {
        "students": count("select count(*) as total from users where role='student'"),
        "achievements": count("select count(*) as total from achievements"),
        "pending": sum(count(f"select count(*) as total from {table} where verification_status='pending'")
                        for table in TABLES),
        "verified": sum(count(f"select count(*) as total from {table} where verification_status='verified'")
                         for table in TABLES),
        "rejected": sum(count(f"select count(*) as total from {table} where verification_status='rejected'")
                         for table in TABLES),
        "achievements_by_category": query_all(
            "select category, count(*) as total from achievements group by category order by total desc"
        ),
        "achievements_by_year": query_all(
            "select year, count(*) as total from achievements group by year order by year"
        ),
        "students_by_program": query_all(
            "select study_program, count(*) as total from student_profiles group by study_program order by total desc"
        ),
    }


@router.get("/activity-logs")
def activity_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(30, ge=1, le=100),
    admin=Depends(require_admin),
):
    return paginate(
        "select l.*, u.name as user_name from activity_logs l left join users u on u.id=l.user_id"
        " order by l.created_at desc",
        "select count(*) as total from activity_logs",
        [], page, per_page,
    )
