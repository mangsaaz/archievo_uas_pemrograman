"""Seeder: buat akun admin dan (opsional) data contoh mahasiswa."""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db import insert, query_one  # noqa: E402
from app.schema import create_schema  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.services.helpers import unique_slug  # noqa: E402


def seed_admin(email: str = "admin@uinjkt.ac.id", password: str = "Admin123!", name: str = "Admin FST") -> None:
    existing = query_one("select id from users where email = ?", (email,))
    if existing:
        print(f"[skip] admin {email} sudah ada")
        return
    insert(
        "insert into users (name, email, password, role) values (?, ?, ?, 'admin')",
        (name, email, hash_password(password)),
    )
    print(f"[ok] admin dibuat: {email} / {password}")


def seed_student(
    email: str = "mahasiswa@uinjkt.ac.id",
    password: str = "Mahasiswa123!",
    name: str = "Nadia Putri",
    nim: str = "1217050001",
) -> None:
    existing = query_one("select id from users where email = ?", (email,))
    if existing:
        print(f"[skip] mahasiswa {email} sudah ada")
        return
    user_id = insert(
        "insert into users (name, email, password, role) values (?, ?, ?, 'student')",
        (name, email, hash_password(password)),
    )
    insert(
        """insert into student_profiles
           (user_id, nim, full_name, slug, study_program, faculty, generation, bio, skills)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            user_id,
            nim,
            name,
            unique_slug(name),
            "Teknik Informatika",
            "Sains dan Teknologi",
            2021,
            "Mahasiswa yang aktif di kompetisi dan organisasi kemahasiswaan.",
            json.dumps(["Python", "React", "Data Analysis"]),
        ),
    )
    insert(
        """insert into achievements
           (user_id, title, description, category, competition_level, organizer,
            achievement_date, year, rank, location, verification_status)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified')""",
        (
            user_id,
            "Juara 1 Hackathon Nasional",
            "Kompetisi pengembangan aplikasi tingkat nasional.",
            "Kompetisi",
            "Nasional",
            "Kementerian Pendidikan",
            "2024-05-12",
            2024,
            "Juara 1",
            "Jakarta",
        ),
    )
    print(f"[ok] mahasiswa dibuat: {email} / {password}")


if __name__ == "__main__":
    create_schema()
    seed_admin()
    seed_student()
