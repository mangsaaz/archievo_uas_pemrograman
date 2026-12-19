"""Token reset password dan pengiriman email melalui SMTP."""
from __future__ import annotations

import hashlib
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from ..config import settings
from ..db import execute, insert, query_one

TOKEN_MINUTES = 30


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _utc_sql(value: datetime) -> str:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def create_reset_token(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_MINUTES)
    execute("delete from password_reset_tokens where user_id = ? and used_at is null", (user_id,))
    insert(
        "insert into password_reset_tokens (user_id, token_hash, expires_at) values (?, ?, ?)",
        (user_id, _token_hash(token), _utc_sql(expires_at)),
    )
    return token


def send_reset_email(recipient: str, token: str) -> None:
    if not all((settings.smtp_host, settings.smtp_user, settings.smtp_password, settings.smtp_from)):
        raise RuntimeError("SMTP reset password belum dikonfigurasi di backend/.env")

    reset_url = f"{settings.frontend_url}/reset-password.html#token={token}"
    message = EmailMessage()
    message["Subject"] = "Reset password Archievo"
    message["From"] = settings.smtp_from
    message["To"] = recipient
    message.set_content(
        "Halo,\n\n"
        "Kami menerima permintaan untuk mengatur ulang password akun Archievo Anda.\n"
        f"Buka tautan berikut dalam waktu {TOKEN_MINUTES} menit:\n\n"
        f"{reset_url}\n\n"
        "Tautan hanya dapat digunakan satu kali. Jika Anda tidak meminta reset password, abaikan email ini.\n\n"
        "Salam,\nTim Archievo"
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
        smtp.ehlo()
        smtp.starttls()
        smtp.ehlo()
        smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(message)


def consume_reset_token(token: str) -> dict | None:
    row = query_one(
        """select id, user_id from password_reset_tokens
           where token_hash = ? and used_at is null and expires_at > datetime('now')""",
        (_token_hash(token),),
    )
    if not row:
        return None
    execute(
        "update password_reset_tokens set used_at = datetime('now') where id = ? and used_at is null",
        (row["id"],),
    )
    return row
