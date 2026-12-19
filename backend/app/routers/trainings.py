"""CRUD pelatihan dan seminar mahasiswa."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, Query, UploadFile

from ..db import execute, insert, query_one
from ..schemas import TrainingIn
from ..security import current_user, owned_record, require_student
from ..services.documentation import delete_documentation
from ..services.helpers import build_filters, log_activity, paginate
from ..services.uploads import delete_upload, save_upload

router = APIRouter(prefix="/api/trainings", tags=["Pelatihan & Seminar"])


@router.get("")
def list_trainings(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    search: str | None = None,
    status: str | None = None,
    kind: str | None = None,
    user=Depends(require_student),
):
    where, params = build_filters(
        "t", search, ("title", "organizer", "description"), status=status, kind=kind
    )
    extra = " and t.user_id = ?" if where else " where t.user_id = ?"
    return paginate(
        f"select t.* from trainings t{where}{extra} order by t.event_date desc, t.id desc",
        f"select count(*) as total from trainings t{where}{extra}",
        [*params, user["id"]],
        page,
        per_page,
    )


@router.post("", status_code=201)
def create_training(data: TrainingIn, user=Depends(require_student)):
    training_id = insert(
        """insert into trainings
           (user_id, title, type, organizer, event_date, duration, description, verification_status)
           values (?, ?, ?, ?, ?, ?, ?, 'pending')""",
        (user["id"], data.title, data.type, data.organizer,
         data.event_date.isoformat() if data.event_date else None,
         data.duration, data.description),
    )
    log_activity(user["id"], "create", f"Menambah pelatihan: {data.title}", "trainings", training_id)
    return query_one("select * from trainings where id = ?", (training_id,))


@router.get("/{training_id}")
def detail_training(training_id: int, user=Depends(current_user)):
    return owned_record("trainings", training_id, user)


@router.put("/{training_id}")
def update_training(training_id: int, data: TrainingIn, user=Depends(require_student)):
    row = owned_record("trainings", training_id, user)
    before = {key: row.get(key) for key in ("title", "type", "organizer", "event_date", "duration", "description", "verification_status")}
    execute(
        """update trainings set title=?, type=?, organizer=?, event_date=?, duration=?,
           description=?, verification_status='pending', rejection_reason=null,
           verified_by=null, verified_at=null, updated_at=datetime('now') where id=?""",
        (data.title, data.type, data.organizer,
         data.event_date.isoformat() if data.event_date else None,
         data.duration, data.description, training_id),
    )
    after_row = query_one("select * from trainings where id = ?", (training_id,))
    after = {key: after_row.get(key) for key in before} if after_row else None
    log_activity(user["id"], "update", f"Memperbarui pelatihan #{training_id}", "trainings", training_id, before_data=before, after_data=after)
    return after_row


@router.delete("/{training_id}", status_code=204)
def delete_training(training_id: int, user=Depends(current_user)):
    row = owned_record("trainings", training_id, user)
    delete_upload(row.get("certificate_file"))
    delete_documentation("training", training_id)
    execute("delete from trainings where id = ?", (training_id,))
    log_activity(user["id"], "delete", f"Menghapus pelatihan #{training_id}", "trainings", training_id)
    return None


@router.post("/{training_id}/certificate")
def upload_certificate(training_id: int, file: UploadFile = File(...), user=Depends(current_user)):
    row = owned_record("trainings", training_id, user)
    meta = save_upload(file, "trainings")
    delete_upload(row.get("certificate_file"))
    execute(
        "update trainings set certificate_file=?, updated_at=datetime('now') where id=?",
        (meta["file_path"], training_id),
    )
    log_activity(user["id"], "update", f"Memperbarui sertifikat pelatihan #{training_id}", "trainings", training_id,
                 before_data={"certificate_file": row.get("certificate_file")}, after_data={"certificate_file": meta["file_path"]})
    return {"certificate_file": meta["file_path"], "message": "Sertifikat tersimpan."}
