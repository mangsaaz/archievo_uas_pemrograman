"""CRUD prestasi + dokumen bukti (PRD FR-ACH-01..06)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile

from ..db import execute, insert, query_all, query_one
from ..schemas import AchievementIn
from ..security import current_user, owned_record, require_student
from ..services.documentation import delete_documentation
from ..services.helpers import build_filters, log_activity, paginate, touch
from ..services.uploads import delete_upload, get_upload, save_upload

router = APIRouter(prefix="/api/achievements", tags=["Prestasi"])


def _with_documents(rows: list[dict]) -> list[dict]:
    for row in rows:
        row["documents"] = query_all(
            "select id, file_name, file_type, file_size, document_type, created_at"
            " from achievement_documents where achievement_id = ? order by id",
            (row["id"],),
        )
    return rows


@router.get("")
def list_achievements(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    search: str | None = None,
    category: str | None = None,
    year: int | None = None,
    status: str | None = None,
    level: str | None = None,
    user=Depends(require_student),
):
    where, params = build_filters(
        "a", search, ("title", "organizer", "description"),
        category=category, year=year, status=status, level=level,
    )
    extra = f" and a.user_id = ?" if where else " where a.user_id = ?"
    result = paginate(
        f"select a.* from achievements a{where}{extra} order by a.created_at desc, a.id desc",
        f"select count(*) as total from achievements a{where}{extra}",
        [*params, user["id"]],
        page,
        per_page,
    )
    result["items"] = _with_documents(result["items"])
    return result


@router.post("", status_code=201)
def create_achievement(data: AchievementIn, user=Depends(require_student)):
    achievement_id = insert(
        """insert into achievements
           (user_id, title, description, category, competition_level, organizer,
            achievement_date, year, rank, location, verification_status)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')""",
        (
            user["id"], data.title, data.description, data.category, data.competition_level,
            data.organizer, data.achievement_date.isoformat() if data.achievement_date else None,
            data.year, data.rank, data.location,
        ),
    )
    log_activity(user["id"], "create", f"Menambah prestasi: {data.title}", "achievements", achievement_id)
    return _with_documents([query_one("select * from achievements where id = ?", (achievement_id,))])[0]


@router.get("/{achievement_id}")
def detail_achievement(achievement_id: int, user=Depends(current_user)):
    row = owned_record("achievements", achievement_id, user)
    return _with_documents([row])[0]


@router.put("/{achievement_id}")
def update_achievement(achievement_id: int, data: AchievementIn, user=Depends(require_student)):
    row = owned_record("achievements", achievement_id, user)
    execute(
        """update achievements set title=?, description=?, category=?, competition_level=?,
           organizer=?, achievement_date=?, year=?, rank=?, location=?,
           verification_status='pending', rejection_reason=null, verified_by=null,
           verified_at=null, submitted_at=datetime('now'), updated_at=datetime('now')
           where id=?""",
        (
            data.title, data.description, data.category, data.competition_level, data.organizer,
            data.achievement_date.isoformat() if data.achievement_date else None, data.year,
            data.rank, data.location, achievement_id,
        ),
    )
    updated_row = query_one("select * from achievements where id=?", (achievement_id,))
    after = {key: updated_row.get(key) for key in row} if updated_row else None
    log_activity(user["id"], "update", f"Memperbarui prestasi #{achievement_id}", "achievements", achievement_id,
                 before_data=row, after_data=after)
    return _with_documents([query_one("select * from achievements where id = ?", (achievement_id,))])[0]


@router.delete("/{achievement_id}", status_code=204)
def delete_achievement(achievement_id: int, user=Depends(current_user)):
    row = owned_record("achievements", achievement_id, user)
    for doc in query_all(
        "select file_path from achievement_documents where achievement_id = ?", (achievement_id,)
    ):
        delete_upload(doc["file_path"])
    delete_documentation("achievement", achievement_id)
    execute("delete from achievements where id = ?", (achievement_id,))
    log_activity(user["id"], "delete", f"Menghapus prestasi #{achievement_id}", "achievements", achievement_id,
                 before_data=row, after_data=None, changed_fields=["record"])
    return None


@router.post("/{achievement_id}/documents", status_code=201)
def upload_document(
    achievement_id: int,
    file: UploadFile = File(...),
    document_type: str = Query("certificate", pattern="^(certificate|photo|other)$"),
    user=Depends(current_user),
):
    owned_record("achievements", achievement_id, user)
    meta = save_upload(file, "achievements")
    doc_id = insert(
        """insert into achievement_documents
           (achievement_id, file_name, file_path, file_type, file_size, document_type)
           values (?, ?, ?, ?, ?, ?)""",
        (achievement_id, meta["file_name"], meta["file_path"], meta["file_type"],
         meta["file_size"], document_type),
    )
    touch("achievements", achievement_id)
    return {"id": doc_id, **meta, "document_type": document_type}


@router.delete("/{achievement_id}/documents/{document_id}", status_code=204)
def delete_document(achievement_id: int, document_id: int, user=Depends(current_user)):
    owned_record("achievements", achievement_id, user)
    doc = query_one(
        "select * from achievement_documents where id = ? and achievement_id = ?",
        (document_id, achievement_id),
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan.")
    delete_upload(doc["file_path"])
    execute("delete from achievement_documents where id = ?", (document_id,))
    return None


@router.get("/documents/{document_id}/file")
def download_document(document_id: int, user=Depends(current_user)):
    doc = query_one("select * from achievement_documents where id = ?", (document_id,))
    if not doc:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan.")
    owned_record("achievements", doc["achievement_id"], user)
    blob = get_upload(doc["file_path"])
    if not blob:
        raise HTTPException(status_code=404, detail="File tidak ada di database Turso.")
    return {
        "file_name": blob["file_name"],
        "file_type": blob["file_type"],
        "stored_name": doc["file_path"].split("/", 1)[1],
        "path": doc["file_path"],
    }
