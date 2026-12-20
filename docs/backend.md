# Archievo Backend

## 1. Ringkasan

Backend Archievo menggunakan FastAPI dan Turso/libSQL melalui HTTP pipeline API. Backend menangani autentikasi, otorisasi role, profil, data portofolio, upload, verifikasi, notifikasi, laporan, activity log, QR Code, dan reset password.

## 2. Struktur

```text
backend/
├── .env                  # lokal, rahasia, tidak di-commit
├── .env.example          # template konfigurasi
├── requirements.txt
├── app/
│   ├── main.py           # FastAPI app dan registrasi router
│   ├── config.py         # konfigurasi environment
│   ├── db.py             # client Turso, query/execute/batch
│   ├── schema.py         # DDL dan pembuatan tabel
│   ├── schemas.py        # Pydantic request/response schemas
│   ├── security.py       # bcrypt, JWT, role dan ownership dependency
│   ├── routers/
│   │   ├── auth.py
│   │   ├── students.py
│   │   ├── achievements.py
│   │   ├── organizations.py
│   │   ├── trainings.py
│   │   ├── admin.py
│   │   ├── reports.py
│   │   ├── documentation.py
│   │   ├── student_portfolio.py
│   │   ├── public.py
│   │   ├── notifications.py
│   │   └── files.py
│   └── services/
│       ├── contacts.py
│       ├── documentation.py
│       ├── helpers.py
│       ├── password_reset.py
│       └── uploads.py
└── scripts/
    └── seed.py
```

## 3. Environment

Buat `backend/.env` dari template `backend/.env.example`:

```env
DATABASE_URL=libsql://database.turso.io
DATABASE_TOKEN=your-turso-token
JWT_SECRET=replace-with-a-long-random-secret
ACCESS_TOKEN_MINUTES=720
FRONTEND_URL=http://localhost:5500
CORS_ORIGINS=http://localhost:5500

# Opsional untuk lupa password melalui SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=sender@example.com
SMTP_FROM=sender@example.com
SMTP_PASSWORD=google-app-password
```

`.env` tidak boleh dimasukkan ke Git. Secret database, JWT, dan SMTP tidak boleh berada di frontend.

## 4. Menjalankan

Dari root proyek:

```powershell
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python backend\scripts\seed.py
uvicorn app.main:app --app-dir backend --reload --port 8000
```

API:

```text
http://localhost:8000
http://localhost:8000/docs
http://localhost:8000/api/health
```

Frontend development berjalan terpisah di `http://localhost:5500` melalui `python serve.py 5500`.

## 5. Endpoint utama

| Domain | Endpoint |
|---|---|
| Auth | `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password` |
| Profil | `/api/profile`, `/api/profile/photo`, `/api/profile/cv`, `/api/profile/contacts` |
| Prestasi | `/api/achievements`, `/api/achievements/{id}`, `/api/achievements/{id}/documents` |
| Organisasi | `/api/organizations`, `/api/organizations/{id}`, `/api/organizations/{id}/document` |
| Pelatihan | `/api/trainings`, `/api/trainings/{id}`, `/api/trainings/{id}/certificate` |
| Dashboard | `/api/dashboard/student`, `/api/admin/stats` |
| Admin/verifikasi | `/api/admin/submissions`, `/api/admin/submissions/{kind}/{id}`, `/api/admin/submissions/{kind}/{id}/review` |
| Mahasiswa admin | `/api/admin/students`, `/api/admin/students/{id}/detail`, `/api/admin/students/{id}/favorite` |
| Laporan | `/api/admin/reports/*` |
| Portofolio | `/api/portfolio`, `/api/portfolio/{identifier}`, `/api/portfolio/{identifier}/qr` |
| Notifikasi | `/api/notifications`, `/api/notifications/{id}`, `/api/notifications/read-all` |
| File | `/api/files/{folder}/{filename}`, `/api/files/admin/{kind}/{id}` |
| Dokumentasi | `/api/documentation/{kind}/{record_id}` |
| Sistem | `/api/health` |

OpenAPI aktual dapat dilihat pada `/docs`.

## 6. Aturan bisnis

- Data baru berstatus `pending`.
- Edit data verified mengembalikannya ke `pending`.
- Admin wajib memberikan alasan ketika menolak.
- Verifikasi/penolakan mencatat admin dan waktu, membuat notifikasi, serta dapat mencatat activity log.
- Mahasiswa hanya dapat mengakses data miliknya.
- Admin dapat meninjau data lintas mahasiswa.
- Portofolio publik hanya mengambil data `verified`.
- Kontak publik hanya ditampilkan jika pengguna mengizinkannya.
- Dokumen privat memerlukan token.

## 7. Upload dan penyimpanan

- Format: PDF, JPG/JPEG, PNG.
- Maksimum: 5 MB per file.
- MIME dan magic bytes diverifikasi.
- Nama file disimpan menggunakan identifier unik.
- Data upload baru disimpan sebagai BLOB di Turso.
- `migrate_local_uploads()` dapat memindahkan file lama dari `backend/uploads/` ke database saat startup.

## 8. Reset password

Reset password ditangani oleh router auth dan service `password_reset.py`:

1. User meminta reset melalui frontend.
2. Backend membuat token sekali pakai dengan masa berlaku terbatas.
3. Jika SMTP tersedia, link dikirim ke email.
4. Link mengarah ke:
   ```text
   http://localhost:5500/reset-password.html#token=<token>
   ```
5. User menyimpan password baru.
6. Token dikonsumsi dan tidak dapat digunakan ulang.

SMTP menggunakan Google App Password, bukan password Gmail biasa. Jika SMTP belum dikonfigurasi, fitur email reset tidak dapat mengirim email.

## 9. Seeder akun demo

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@uinjkt.ac.id` | `Admin123!` |
| Mahasiswa | `mahasiswa@uinjkt.ac.id` | `Mahasiswa123!` |

Ganti credential demo sebelum deployment.

## 10. Keamanan

- Password di-hash dengan bcrypt.
- JWT digunakan untuk sesi API.
- Role dan ownership diperiksa di backend.
- Query memakai parameter binding.
- CORS dibatasi melalui `CORS_ORIGINS`.
- `.env` tidak boleh di-commit.
- File privat tidak disajikan melalui endpoint anonim.
- Upload dibatasi ukuran, tipe, dan signature.

## 11. Verifikasi codebase

Pemeriksaan terakhir:

- Seluruh file Python berhasil dikompilasi.
- FastAPI berhasil memuat seluruh router.
- OpenAPI menghasilkan 58 path API.
- `/api/health` berhasil mengembalikan status database Turso `ok` saat konfigurasi tersedia.
