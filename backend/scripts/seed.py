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


def seed_demo_submissions() -> None:
    """Tambahkan 15 pengajuan demo yang bervariasi dan aman dijalankan ulang."""
    admin = query_one("select id from users where email = ? and role = 'admin'", ("admin@uinjkt.ac.id",))
    if not admin:
        print("[skip] admin demo belum tersedia")
        return

    students = [
        ("demo.andi@uinjkt.ac.id", "Andi Pratama", "1217050101", "Teknik Informatika", 2022),
        ("demo.siti@uinjkt.ac.id", "Siti Rahma", "1217050102", "Sistem Informasi", 2023),
        ("demo.bagas@uinjkt.ac.id", "Bagas Saputra", "1217050103", "Teknik Industri", 2022),
        ("demo.laras@uinjkt.ac.id", "Laras Wulandari", "1217050104", "Biologi", 2024),
        ("demo.fajar@uinjkt.ac.id", "Fajar Maulana", "1217050105", "Matematika", 2023),
    ]
    student_ids: list[int] = []
    for email, name, nim, program, generation in students:
        existing = query_one("select id from users where email = ?", (email,))
        if existing:
            user_id = int(existing["id"])
        else:
            user_id = insert(
                "insert into users (name, email, password, role) values (?, ?, ?, 'student')",
                (name, email, hash_password("Demo123!")),
            )
            insert(
                """insert into student_profiles
                   (user_id, nim, full_name, slug, study_program, faculty, generation, bio)
                   values (?, ?, ?, ?, ?, ?, ?, ?)""",
                (user_id, nim, name, unique_slug(name), program, "Sains dan Teknologi", generation,
                 "Akun demo untuk pengujian verifikasi admin."),
            )
        student_ids.append(user_id)

    marker = "[DEMO-VERIFIKASI-15]"
    if query_one("select id from achievements where description like ?", (f"%{marker}%",)):
        print("[skip] 15 data demo verifikasi sudah ada")
        return

    achievements = [
        ("Juara 1 Hackathon Kampus", "Kompetisi pengembangan aplikasi", "Kompetisi", "Universitas", "2026-02-14", 2026, "Juara 1", "Depok", "pending"),
        ("Presenter Konferensi Data", "Presentasi riset data mahasiswa", "Penelitian", "Nasional", "2025-08-21", 2025, "Presenter", "Bandung", "verified"),
        ("Medali Perak Olimpiade Sains", "Kompetisi sains tingkat nasional", "Akademik", "Nasional", "2024-06-11", 2024, "Medali Perak", "Jakarta", "rejected"),
        ("Desain Produk Inovatif", "Kompetisi desain produk berkelanjutan", "Nonakademik", "Regional", "2023-11-04", 2023, "Finalis", "Bogor", "pending"),
        ("Esai Nasional Literasi Digital", "Lomba penulisan esai", "Kompetisi", "Nasional", "2022-09-18", 2022, "Juara 3", "Yogyakarta", "verified"),
    ]
    organizations = [
        ("BEM Fakultas Sains dan Teknologi", "Ketua Divisi PSDM", "2025-01-15", "2026-01-15", "Mengelola program pengembangan mahasiswa.", "pending"),
        ("Himpunan Mahasiswa Informatika", "Sekretaris", "2024-02-01", "2025-01-31", "Mengelola administrasi organisasi.", "verified"),
        ("Komunitas Relawan Kampus", "Anggota", "2023-07-10", "2024-07-10", "Kegiatan sosial dan pengabdian masyarakat.", "rejected"),
        ("UKM Penalaran", "Koordinator Acara", "2025-08-01", "2026-06-30", "Menyiapkan agenda diskusi ilmiah.", "pending"),
        ("Panitia PKKMB", "Koordinator Lapangan", "2022-08-15", "2022-09-15", "Mendukung orientasi mahasiswa baru.", "verified"),
    ]
    trainings = [
        ("Pelatihan Python untuk Data", "Pelatihan", "DataCamp Kampus", "2026-01-20", "12 jam", "Dasar pemrograman Python untuk analisis data.", "pending"),
        ("Seminar Nasional AI dan Etika", "Seminar", "Fakultas Sains dan Teknologi", "2025-10-12", "1 hari", "Seminar tentang penerapan AI yang bertanggung jawab.", "verified"),
        ("Workshop Public Speaking", "Pelatihan", "Career Center", "2024-04-08", "8 jam", "Latihan presentasi dan komunikasi profesional.", "rejected"),
        ("Seminar Kewirausahaan Mahasiswa", "Seminar", "Inkubator Bisnis Kampus", "2023-05-27", "4 jam", "Pengenalan validasi ide bisnis mahasiswa.", "pending"),
        ("Pelatihan Keselamatan Laboratorium", "Pelatihan", "Laboratorium Terpadu", "2022-03-16", "6 jam", "Prosedur keselamatan kerja di laboratorium.", "verified"),
    ]

    for index, row in enumerate(achievements):
        user_id = student_ids[index]
        title, description, category, level, achievement_date, year, rank, location, status = row
        insert(
            """insert into achievements
               (user_id, title, description, category, competition_level, organizer,
                achievement_date, year, rank, location, verification_status, rejection_reason, verified_by, verified_at)
               values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, case when ? = 'verified' then datetime('now') else null end)""",
            (user_id, f"{marker} {title}", description, category, level, "Panitia Demo Archievo",
             achievement_date, year, rank, location, status,
             "Dokumen bukti belum sesuai." if status == "rejected" else None,
             admin["id"] if status != "pending" else None, status),
        )

    for index, row in enumerate(organizations):
        user_id = student_ids[index]
        name, position, start_date, end_date, description, status = row
        insert(
            """insert into organizations
               (user_id, organization_name, position, start_date, end_date, description,
                verification_status, rejection_reason, verified_by, verified_at)
               values (?, ?, ?, ?, ?, ?, ?, ?, ?, case when ? = 'verified' then datetime('now') else null end)""",
            (user_id, f"{marker} {name}", position, start_date, end_date, description, status,
             "Periode kegiatan perlu dikonfirmasi." if status == "rejected" else None,
             admin["id"] if status != "pending" else None, status),
        )

    for index, row in enumerate(trainings):
        user_id = student_ids[index]
        title, training_type, organizer, event_date, duration, description, status = row
        insert(
            """insert into trainings
               (user_id, title, type, organizer, event_date, duration, description,
                verification_status, rejection_reason, verified_by, verified_at)
               values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, case when ? = 'verified' then datetime('now') else null end)""",
            (user_id, f"{marker} {title}", training_type, organizer, event_date, duration, description, status,
             "Sertifikat tidak terbaca." if status == "rejected" else None,
             admin["id"] if status != "pending" else None, status),
        )
    print("[ok] 15 data demo verifikasi dibuat: 5 prestasi, 5 organisasi, 5 pelatihan/seminar")


if __name__ == "__main__":
    create_schema()
    seed_admin()
    seed_student()
    seed_demo_submissions()
