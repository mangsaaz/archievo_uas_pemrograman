"""Password hashing, JWT, dan dependency otorisasi berbasis role."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from .config import settings
from .db import query_one

bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except ValueError:
        return False


def create_access_token(user: dict[str, Any]) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_minutes)
    payload = {"sub": str(user["id"]), "role": user["role"], "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def _load_user(user_id: int) -> dict[str, Any]:
    user = query_one(
        """
        select u.id, u.name, u.email, u.role, u.language, u.created_at,
               p.nim, p.full_name, p.slug
        from users u
        left join student_profiles p on p.user_id = u.id
        where u.id = ?
        """,
        (user_id,),
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi tidak valid, silakan login ulang.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict[str, Any]:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak ditemukan.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = jwt.decode(
            credentials.credentials, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
        user_id = int(payload.get("sub", ""))
    except (JWTError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak valid.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    return _load_user(user_id)


def require_student(user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    if user["role"] != "student":
        raise HTTPException(status_code=403, detail="Hanya mahasiswa yang dapat mengakses.")
    return user


def require_admin(user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat mengakses.")
    return user


def require_student_or_admin(user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    """Portofolio publik & favorit dapat diakses mahasiswa maupun admin."""
    if user["role"] not in {"student", "admin"}:
        raise HTTPException(status_code=403, detail="Akses ditolak.")
    return user


def owned_record(table: str, record_id: int, user: dict[str, Any]) -> dict[str, Any]:
    """Pastikan mahasiswa hanya mengakses datanya sendiri; admin bebas."""
    row = query_one(f"select * from {table} where id = ?", (record_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan.")
    if user["role"] == "student" and row["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Anda tidak berhak mengakses data ini.")
    return row
