"""API verifikasi admin, statistik, daftar mahasiswa, dan activity log."""
from __future__ import annotations

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from ..db import execute, query_all, query_one
from ..schemas import VerificationIn
from ..security import require_admin
from ..services.documentation import delete_documentation
from ..services.helpers import log_activity, notify, paginate
from ..services.uploads import delete_upload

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
    category: str | None = None,
    year: int | None = Query(None, ge=1900, le=2200),
    start_date: str | None = None,
    end_date: str | None = None,
    training_type: str | None = None,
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
        if category and table == "achievements":
            conditions.append("category = ?")
            params.append(category)
        if year is not None and table == "achievements":
            conditions.append("year = ?")
            params.append(year)
        if year is not None and table == "trainings":
            conditions.append("cast(strftime('%Y', event_date) as integer) = ?")
            params.append(year)
        if start_date and table == "organizations":
            conditions.append("(end_date is null or end_date >= ?)")
            params.append(start_date)
        if end_date and table == "organizations":
            conditions.append("(start_date is null or start_date <= ?)")
            params.append(end_date)
        if training_type and table == "trainings":
            conditions.append("type = ?")
            params.append(training_type)
        if search:
            search_columns = {
                "achievements": ("title", "organizer", "description", "category", "competition_level", "rank", "location"),
                "organizations": ("organization_name", "position", "description"),
                "trainings": ("title", "organizer", "type", "description"),
            }[table]
            text_conditions = " or ".join(f"{column} like ?" for column in search_columns)
            conditions.append(
                f"({text_conditions} or user_id in "
                "(select u.id from users u left join student_profiles p on p.user_id=u.id "
                "where u.name like ? or p.nim like ?))"
            )
            term = f"%{search}%"
            params.extend([term] * (len(search_columns) + 2))
        where = " where " + " and ".join(conditions) if conditions else ""
        unions.append(
            f"select '{kind_name}' as kind, id, user_id, {title_col} as title,"
            f" {('category' if table == 'achievements' else 'null')} as category,"
            f" {('year' if table == 'achievements' else 'null')} as year,"
            f" {('position' if table == 'organizations' else 'null')} as position,"
            f" {('organizer' if table in {'achievements', 'trainings'} else 'null')} as organizer,"
            f" {('start_date' if table == 'organizations' else 'null')} as start_date,"
            f" {('end_date' if table == 'organizations' else 'null')} as end_date,"
            f" {('type' if table == 'trainings' else 'null')} as training_type,"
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
    before = {"verification_status": row.get("verification_status"), "rejection_reason": row.get("rejection_reason")}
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
    updated_row = query_one(f"select * from {table} where id=?", (record_id,))
    after = {"verification_status": updated_row.get("verification_status"), "rejection_reason": updated_row.get("rejection_reason")} if updated_row else None
    log_activity(admin["id"], data.status, f"{data.status.title()} {noun} #{record_id}", table, record_id,
                 before_data=before, after_data=after)

    return query_one(f"select * from {table} where id=?", (record_id,))


@router.delete("/submissions/{kind}/{record_id}", status_code=204)
def admin_delete_submission(kind: str, record_id: int, admin=Depends(require_admin)):
    table = _type(kind)
    row = query_one(f"select * from {table} where id=?", (record_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Pengajuan tidak ditemukan.")
    if table == "achievements":
        for doc in query_all("select file_path from achievement_documents where achievement_id=?", (record_id,)):
            delete_upload(doc["file_path"])
        execute("delete from achievement_documents where achievement_id=?", (record_id,))
    delete_documentation(kind, record_id)
    execute(f"delete from {table} where id=?", (record_id,))
    log_activity(admin["id"], "admin_delete", f"Menghapus {kind} #{record_id}", table, record_id,
                 before_data=row, after_data=None, changed_fields=["record"])
    return None


@router.get("/study-programs")
def list_study_programs(admin=Depends(require_admin)):
    return {"items": [row["study_program"] for row in query_all(
        "select distinct study_program from student_profiles "
        "where study_program is not null and study_program <> '' "
        "order by study_program"
    )]}


@router.get("/students")
def list_students(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    category: str | None = None,
    year: int | None = Query(None, ge=1900, le=2200),
    generation: int | None = Query(None, ge=1900, le=2200),
    kind: str | None = None,
    training_type: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    study_program: str | None = None,
    favorites_only: bool = False,
    admin=Depends(require_admin),
):
    conditions: list[str] = ["u.role = 'student'"]
    profile_params: list[object] = []
    search_params: list[object] = []
    if search:
        keyword = f"%{search}%"
        conditions.append(
            "(u.name like ? or u.email like ? or p.nim like ? "
            "or exists (select 1 from achievements sa where sa.user_id=u.id "
            "and (sa.title like ? or sa.description like ? or sa.organizer like ?)))"
        )
        search_params.extend([keyword] * 6)

    if kind not in {None, 'all', 'achievement', 'organization', 'training'}:
        raise HTTPException(status_code=422, detail="Jenis data tidak valid.")
    achievement_filters: list[str] = []
    achievement_params: list[object] = []
    if category and kind in {None, 'all', 'achievement'}:
        achievement_filters.append("a.category = ?")
        achievement_params.append(category)
    if year is not None and kind in {None, 'all', 'achievement'}:
        achievement_filters.append("a.year = ?")
        achievement_params.append(year)

    organization_filters: list[str] = []
    organization_params: list[object] = []
    if start_date and kind == 'organization':
        organization_filters.append("o.start_date >= ?")
        organization_params.append(start_date)
    if end_date and kind == 'organization':
        organization_filters.append("coalesce(o.end_date, o.start_date) <= ?")
        organization_params.append(end_date)

    training_filters: list[str] = []
    training_params: list[object] = []
    if year is not None and kind == 'training':
        training_filters.append("cast(substr(t.event_date, 1, 4) as integer) = ?")
        training_params.append(year)
    if training_type and kind == 'training':
        training_filters.append("t.type = ?")
        training_params.append(training_type)

    if kind in {None, 'all', 'achievement'}:
        achievement_where = " and ".join(["a.user_id = u.id", *achievement_filters])
        conditions.append(f"exists (select 1 from achievements a where {achievement_where})")
    elif kind == 'organization':
        conditions.append("exists (select 1 from organizations o where " + " and ".join(["o.user_id = u.id", *organization_filters]) + ")")
    elif kind == 'training':
        conditions.append("exists (select 1 from trainings t where " + " and ".join(["t.user_id = u.id", *training_filters]) + ")")

    if generation is not None:
        conditions.append("p.generation = ?")
        profile_params.append(generation)
    if study_program:
        conditions.append("p.study_program = ?")
        profile_params.append(study_program)
    if favorites_only:
        conditions.append("exists (select 1 from admin_favorites f where f.admin_id = ? and f.student_id = u.id)")
        profile_params.append(admin["id"])
    where = " where " + " and ".join(conditions)
    achievement_where = " and ".join(["a.user_id = u.id", *achievement_filters])
    organization_where = " and ".join(["oo.user_id = u.id", *organization_filters])
    training_where = " and ".join(["tt.user_id = u.id", *training_filters])
    matching_count = f"(select count(*) from achievements a where {achievement_where})"
    matching_titles = f"(select group_concat(a.title, '||') from achievements a where {achievement_where})"
    count_sql = "select count(*) as total from users u join student_profiles p on p.user_id=u.id" + where
    where_params = [*search_params, *achievement_params, *organization_params, *training_params, *profile_params]
    count_params = [*achievement_params, *organization_params, *training_params, *profile_params]
    total = int((query_one(count_sql, where_params) or {}).get("total") or 0)
    offset = (page - 1) * per_page
    rows = query_all(
        "select u.id,u.name,u.email,u.created_at,p.nim,p.study_program,p.generation,p.slug,p.photo,"
        f"{matching_count} as matching_achievements,{matching_titles} as matching_achievement_titles, "
        f"(select count(*) from organizations oo where {organization_where}) as organization_count, "
        f"(select group_concat(oo.organization_name, '||') from organizations oo where {organization_where}) as organization_titles, "
        f"(select count(*) from trainings tt where {training_where}) as training_count, "
        f"(select group_concat(tt.title, '||') from trainings tt where {training_where}) as training_titles, "
        f"exists (select 1 from admin_favorites f where f.admin_id=? and f.student_id=u.id) as is_favorite"
        f" from users u join student_profiles p on p.user_id=u.id{where} order by u.created_at desc limit ? offset ?",
        [*achievement_params, *achievement_params, *organization_params, *organization_params,
         *training_params, *training_params, admin["id"], *where_params, per_page, offset],
    )
    return {
        "items": rows,
        "meta": {"page": page, "per_page": per_page, "total": total,
                 "pages": (total + per_page - 1) // per_page,
                 "has_next": page < (total + per_page - 1) // per_page,
                 "has_prev": page > 1},
    }


def _documentation_list(kind: str, record_id: int) -> list[dict]:
    return query_all(
        "select id, file_name, file_path, file_type, file_size from documentation_files"
        " where kind=? and record_id=? order by id",
        (kind, record_id),
    )


def _single_evidence(table: str, field: str, record_id: int) -> list[dict]:
    row = query_one(f"select {field} as path from {table} where id=?", (record_id,))
    path = (row or {}).get("path")
    if not path:
        return []
    return [{"id": record_id, "file_name": path.split("/")[-1], "file_path": path,
             "file_type": None, "file_size": None,
             "document_type": "certificate" if table == "trainings" else "other"}]


@router.get("/students/{student_id}/detail")
def student_detail(student_id: int, admin=Depends(require_admin)):
    student = query_one(
        "select u.id,u.name,u.email,p.nim,p.study_program,p.generation,p.photo,p.slug,p.bio "
        "from users u join student_profiles p on p.user_id=u.id "
        "where u.id=? and u.role='student'",
        (student_id,),
    )
    if not student:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan.")
    student["achievements"] = query_all(
        "select id,title,category,competition_level,organizer,year,rank,verification_status,verified_at, "
        "(select count(*) from achievement_documents d where d.achievement_id=achievements.id) as document_count "
        "from achievements where user_id=? order by year desc, id desc", (student_id,)
    )
    student["organizations"] = query_all(
        "select id,organization_name,position,start_date,end_date,verification_status,verified_at, "
        "case when document_file is not null and document_file <> '' then 1 else 0 end as has_document "
        "from organizations where user_id=? order by start_date desc, id desc", (student_id,)
    )
    student["trainings"] = query_all(
        "select id,title,type,organizer,event_date,duration,verification_status,verified_at, "
        "case when certificate_file is not null and certificate_file <> '' then 1 else 0 end as has_document "
        "from trainings where user_id=? order by event_date desc, id desc", (student_id,)
    )
    # Lampiran bukti + dokumentasi tambahan untuk tombol "Lihat" di detail.
    for item in student["achievements"]:
        item["evidence"] = query_all(
            "select id, file_name, file_path, file_type, file_size, document_type from achievement_documents"
            " where achievement_id=? order by id", (item["id"],))
        item["documentation"] = _documentation_list("achievement", item["id"])
    for item in student["organizations"]:
        item["evidence"] = _single_evidence("organizations", "document_file", item["id"])
        item["documentation"] = _documentation_list("organization", item["id"])
    for item in student["trainings"]:
        item["evidence"] = _single_evidence("trainings", "certificate_file", item["id"])
        item["documentation"] = _documentation_list("training", item["id"])
    student["is_favorite"] = bool(query_one(
        "select id from admin_favorites where admin_id=? and student_id=?", (admin["id"], student_id)
    ))
    return student


@router.post("/students/{student_id}/favorite", status_code=201)
def add_favorite(student_id: int, admin=Depends(require_admin)): 
    if not query_one("select id from users where id=? and role='student'", (student_id,)):
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan.")
    existing = query_one("select id from admin_favorites where admin_id=? and student_id=?", (admin["id"], student_id))
    if not existing:
        execute("insert into admin_favorites (admin_id, student_id) values (?, ?)", (admin["id"], student_id))
        student = query_one("select name from users where id=?", (student_id,))
        log_id = log_activity(admin["id"], "favorite_added", f"Menambahkan {(student or {}).get('name', 'mahasiswa')} ke favorit.", "admin_favorites", student_id)
    else:
        log_id = None
    return {"ok": True, "logged": log_id is not None, "log_id": log_id}


@router.delete("/students/{student_id}/favorite")
def remove_favorite(student_id: int, admin=Depends(require_admin)):
    existing = query_one("select id from admin_favorites where admin_id=? and student_id=?", (admin["id"], student_id))
    execute("delete from admin_favorites where admin_id=? and student_id=?", (admin["id"], student_id))
    student = query_one("select name from users where id=?", (student_id,))
    log_id = log_activity(admin["id"], "favorite_removed", f"Menghapus {student.get('name', 'mahasiswa') if student else 'mahasiswa'} dari favorit.", "admin_favorites", student_id) if existing else None
    return {"ok": True, "logged": log_id is not None, "log_id": log_id}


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
        "submissions_by_kind": {
            "achievement": count("select count(*) as total from achievements where verification_status='pending'"),
            "organization": count("select count(*) as total from organizations where verification_status='pending'"),
            "training": count("select count(*) as total from trainings where verification_status='pending'"),
        },
        "achievements_by_category": query_all(
            "select category, count(*) as total from achievements group by category order by total desc"
        ),
        "achievements_by_year": query_all(
            "select year, count(*) as total from achievements where year is not null group by year order by year"
        ),
        "trainings_by_year": query_all(
            "select cast(strftime('%Y', event_date) as integer) as year, count(*) as total from trainings "
            "where event_date is not null group by year order by year"
        ),
        "students_by_program": query_all(
            "select study_program, count(*) as total from student_profiles group by study_program order by total desc"
        ),
        "student_ranking": query_all(
            "select u.id, u.name, p.nim, p.study_program, p.photo, count(a.id) as verified_achievements "
            "from users u join student_profiles p on p.user_id=u.id "
            "join achievements a on a.user_id=u.id and a.verification_status='verified' "
            "where u.role='student' "
            "group by u.id, u.name, p.nim, p.study_program, p.photo "
            "order by verified_achievements desc, u.name asc limit 10"
        ),
    }


@router.post("/activity-logs/record", status_code=201)
def record_activity(data: dict = Body(...), admin=Depends(require_admin)):
    action = data.get("action")
    feature = data.get("table_name")
    if action not in {"export", "print"} or feature != "reports":
        raise HTTPException(status_code=422, detail="Aktivitas tidak valid.")
    log_activity(admin["id"], action, data.get("description") or "Aktivitas laporan.", feature)
    return {"ok": True}


@router.get("/activity-logs")
def activity_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(30, ge=1, le=100),
    role: str | None = None,
    action: str | None = None,
    feature: str | None = None,
    table_name: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    search: str | None = None,
    admin=Depends(require_admin),
):
    conditions: list[str] = []
    params: list[object] = []
    if role:
        conditions.append("l.role = ?")
        params.append(role)
    if action:
        # Dukung beberapa aksi sekaligus, dipisah koma (mis. "create,update,delete").
        actions = [a.strip() for a in action.split(",") if a.strip()]
        if actions:
            placeholders = ",".join(["?"] * len(actions))
            conditions.append(f"l.action in ({placeholders})")
            params.extend(actions)
    selected_feature = feature or table_name
    # Hanya fitur yang benar-benar memiliki pencatatan tahap awal.
    if selected_feature:
        if selected_feature not in {"users", "student_profiles", "profile_contacts", "achievements", "organizations", "trainings", "admin_favorites", "portfolio_favorites", "reports"}:
            return {"items": [], "meta": {"page": page, "per_page": per_page, "total": 0, "pages": 0, "has_prev": False, "has_next": False}}
        conditions.append("l.table_name = ?")
        params.append(selected_feature)
    if start_date:
        conditions.append("date(l.created_at) >= ?")
        params.append(start_date)
    if end_date:
        conditions.append("date(l.created_at) <= ?")
        params.append(end_date)
    if search:
        keyword = f"%{search}%"
        conditions.append(
            "(u.name like ? or u.email like ? or "
            "exists (select 1 from student_profiles p where p.user_id=l.user_id and p.nim like ?))"
        )
        params.extend([keyword, keyword, keyword])
    where = " where " + " and ".join(conditions) if conditions else ""
    from_sql = "from activity_logs l left join users u on u.id=l.user_id"
    return paginate(
        f"select l.*, u.name as user_name {from_sql}{where}" " order by l.created_at desc",
        f"select count(*) as total {from_sql}{where}",
        params, page, per_page,
    )
