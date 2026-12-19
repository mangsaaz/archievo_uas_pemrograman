"""CRUD organisasi mahasiswa."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile

from ..db import execute, insert, query_one
from ..schemas import OrganizationIn
from ..security import current_user, owned_record, require_student
from ..services.documentation import delete_documentation
from ..services.helpers import build_filters, log_activity, paginate
from ..services.uploads import delete_upload, save_upload

router = APIRouter(prefix="/api/organizations", tags=["Organisasi"])


@router.get("")
def list_organizations(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    search: str | None = None,
    status: str | None = None,
    user=Depends(require_student),
):
    where, params = build_filters("o", search, ("organization_name", "position", "description"), status=status)
    extra = " and o.user_id = ?" if where else " where o.user_id = ?"
    return paginate(
        f"select o.* from organizations o{where}{extra} order by o.start_date desc, o.id desc",
        f"select count(*) as total from organizations o{where}{extra}",
        [*params, user["id"]],
        page,
        per_page,
    )


@router.post("", status_code=201)
def create_organization(data: OrganizationIn, user=Depends(require_student)):
    org_id = insert(
        """insert into organizations
           (user_id, organization_name, position, start_date, end_date, description, verification_status)
           values (?, ?, ?, ?, ?, ?, 'pending')""",
        (user["id"], data.organization_name, data.position,
         data.start_date.isoformat() if data.start_date else None,
         data.end_date.isoformat() if data.end_date else None, data.description),
    )
    log_activity(user["id"], "create", f"Menambah organisasi: {data.organization_name}", "organizations", org_id)
    return query_one("select * from organizations where id = ?", (org_id,))


@router.get("/{org_id}")
def detail_organization(org_id: int, user=Depends(current_user)):
    return owned_record("organizations", org_id, user)


@router.put("/{org_id}")
def update_organization(org_id: int, data: OrganizationIn, user=Depends(require_student)):
    row = owned_record("organizations", org_id, user)
    before = {key: row.get(key) for key in ("organization_name", "position", "start_date", "end_date", "description", "verification_status")}
    execute(
        """update organizations set organization_name=?, position=?, start_date=?, end_date=?,
           description=?, verification_status='pending', rejection_reason=null, verified_by=null,
           verified_at=null, updated_at=datetime('now') where id=?""",
        (data.organization_name, data.position,
         data.start_date.isoformat() if data.start_date else None,
         data.end_date.isoformat() if data.end_date else None, data.description, org_id),
    )
    after_row = query_one("select * from organizations where id = ?", (org_id,))
    after = {key: after_row.get(key) for key in before} if after_row else None
    log_activity(user["id"], "update", f"Memperbarui organisasi #{org_id}", "organizations", org_id, before_data=before, after_data=after)
    return after_row


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, user=Depends(current_user)):
    row = owned_record("organizations", org_id, user)
    delete_upload(row.get("document_file"))
    delete_documentation("organization", org_id)
    execute("delete from organizations where id = ?", (org_id,))
    log_activity(user["id"], "delete", f"Menghapus organisasi #{org_id}", "organizations", org_id)
    return None


@router.post("/{org_id}/document")
def upload_document(org_id: int, file: UploadFile = File(...), user=Depends(current_user)):
    row = owned_record("organizations", org_id, user)
    meta = save_upload(file, "organizations")
    delete_upload(row.get("document_file"))
    execute(
        "update organizations set document_file=?, updated_at=datetime('now') where id=?",
        (meta["file_path"], org_id),
    )
    log_activity(user["id"], "update", f"Memperbarui dokumen organisasi #{org_id}", "organizations", org_id,
                 before_data={"document_file": row.get("document_file")}, after_data={"document_file": meta["file_path"]})
    return {"document_file": meta["file_path"], "message": "Dokumen pendukung tersimpan."}
