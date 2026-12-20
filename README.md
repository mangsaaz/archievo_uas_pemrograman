# Archievo — Student Achievement & Portfolio System

Aplikasi portofolio mahasiswa untuk mencatat prestasi, organisasi, dan pelatihan, dengan verifikasi admin dan halaman portofolio publik. Proyek dibuat untuk tugas UAS Fakultas Sains dan Teknologi.

**Teknologi:** HTML/CSS/JavaScript · FastAPI · Turso (libSQL)

## Fitur

- Autentikasi mahasiswa dan admin dengan bcrypt + JWT, serta pembatasan role dan kepemilikan data.
- Profil mahasiswa dan indikator kelengkapan profil.
- CRUD prestasi, organisasi, pelatihan/seminar, termasuk upload bukti.
- Alur verifikasi admin: pending, verified, rejected dengan alasan penolakan.
- Notifikasi perubahan status, dashboard statistik, filter, pencarian, dan pagination.
- Portofolio publik hanya menampilkan data terverifikasi, QR Code, dan opsi cetak/simpan PDF.
- Ekspor laporan prestasi ke CSV.

## Menjalankan secara lokal

### Persyaratan

- Python 3.10 atau lebih baru
- Akun/database Turso

### 1. Siapkan konfigurasi

```bash
cd backend
cp .env.example .env
```

Isi `DATABASE_URL` dan `DATABASE_TOKEN` dari Turso. Buat `JWT_SECRET` acak, misalnya:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Jangan bagikan atau commit `backend/.env`.

### 2. Instal dan jalankan backend

Dari folder root proyek:

```bash
python -m venv .venv
```

Aktifkan environment:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1

# Linux / macOS / WSL
source .venv/bin/activate
```

Lanjutkan:

```bash
pip install -r backend/requirements.txt
python backend/scripts/seed.py
uvicorn app.main:app --app-dir backend --reload --port 8000
```

Backend membuat tabel Turso saat seeder dijalankan. Dokumentasi API interaktif tersedia di <http://localhost:8000/docs> dan health check di <http://localhost:8000/api/health>.

### 3. Sajikan frontend

Di terminal kedua, dari root proyek:

```bash
python serve.py 5500
```

Buka <http://localhost:5500>. Server ini menyajikan folder `frontend/` dan menonaktifkan cache saat development. Jangan membuka HTML langsung dengan `file://` karena API/browser membutuhkan origin HTTP.

### Akun demo seeder

| Peran | Email | Password |
| --- | --- | --- |
| Admin | `admin@uinjkt.ac.id` | `Admin123!` |
| Mahasiswa | `mahasiswa@uinjkt.ac.id` | `Mahasiswa123!` |

Ganti password sebelum demo/penerapan yang lebih luas. Seeder tidak mengubah akun yang sudah ada.

## Halaman

| File | Fungsi |
| --- | --- |
| `index.html` | Landing page dan sign in/sign up |
| `mahasiswa.html` | Dashboard, profil, prestasi, organisasi, pelatihan, notifikasi |
| `admin.html` | Statistik, verifikasi, mahasiswa, laporan, activity log |
| `portfolio.html` | Tampilan portofolio publik (`?u=slug`) |

## Struktur proyek

```text
.
├── backend/
│   ├── app/              # FastAPI app, router, validasi, auth, akses database
│   ├── scripts/seed.py   # inisialisasi tabel + akun demo
│   ├── uploads/          # berkas lokal, tidak dimasukkan Git
│   ├── .env.example      # template konfigurasi aman
│   └── requirements.txt
├── frontend/
│   ├── *.html
│   ├── js/
│   ├── css/
│   └── assets/
├── backend/
├── docs/
│   ├── PRD.md
│   ├── frontend.md
│   └── backend.md
└── serve.py
```

## Keamanan

- Token Turso hanya digunakan backend, tidak disimpan dalam frontend.
- Simpan URL/token Turso dan `JWT_SECRET` hanya dalam file `.env` lokal atau secret manager hosting.
- `.env`, environment Python, dan unggahan pengguna dikecualikan dari Git.
- Dokumen bukti hanya dapat dibuka oleh pemilik atau admin; portofolio publik memfilter status terverifikasi.
- Upload dibatasi ke PDF/JPG/JPEG/PNG, maksimum 5 MB, dan diperiksa berdasarkan MIME serta signature file.

## Catatan

- Unggahan sekarang disimpan di disk lokal. Untuk deploy serverless/lebih dari satu instance, pindahkan berkas ke object storage.
- Tombol unduh PDF membuka dialog cetak browser; pilih **Save as PDF**.
- Pengaturan bahasa bilingual, PDF server-side, dan beberapa fitur P1/P2 lain dari PRD masih dapat dikembangkan selanjutnya.

## Lisensi

Untuk keperluan akademik. Tambahkan lisensi jika proyek akan dibagikan atau digunakan di luar tugas kampus.
