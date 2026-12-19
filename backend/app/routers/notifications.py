"""Notifikasi pengguna (PRD FR-NOT-01..03)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import execute, query_one
from ..security import current_user
from ..services.helpers import count_unread, paginate

router = APIRouter(prefix="/api/notifications", tags=["Notifikasi"])


@router.get("")
def list_notifications(
    page: int = Query(1, ge=1),
    per_page: int = Query(15, ge=1, le=100),
    unread_only: bool = False,
    user=Depends(current_user),
):
    where = " where user_id = ?" + (" and is_read = 0" if unread_only else "")
    result = paginate(
        f"select * from notifications{where} order by created_at desc, id desc",
        f"select count(*) as total from notifications{where}",
        [user["id"]], page, per_page,
    )
    result["unread"] = count_unread(user["id"])
    return result


@router.patch("/{notification_id}")
def mark_read(notification_id: int, user=Depends(current_user)):
    notif = query_one(
        "select * from notifications where id = ? and user_id = ?", (notification_id, user["id"])
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan.")
    execute("update notifications set is_read = 1 where id = ?", (notification_id,))
    return {"id": notification_id, "is_read": True, "unread": count_unread(user["id"])}


@router.post("/read-all")
def mark_all_read(user=Depends(current_user)):
    execute("update notifications set is_read = 1 where user_id = ? and is_read = 0", (user["id"],))
    return {"unread": 0}


@router.delete("/read")
def delete_read_notifications(user=Depends(current_user)):
    execute("delete from notifications where user_id = ? and is_read = 1", (user["id"],))
    return {"deleted": True}
