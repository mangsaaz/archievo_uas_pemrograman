# Archievo Backend (FastAPI + Turso)

Backend untuk **PRD Achievo – Student Achievement & Portfolio System**.
Database: Turso (libSQL) lewat HTTP pipeline API — tanpa library native.

## Menjalankan

```bash
cd backend
pip install -r requirements.txt
python scripts/seed.py                 # buat tabel + akun admin & mahasiswa contoh
uvicorn app.main:app --reload --port 8000
```

Dokumentasi API interaktif: <http://localhost:8000/docs>

Variabel di `backend/.env`:

```env
DATABASE_URL=libsql://...turso.io
DATABASE_TOKEN=...
JWT_SECRET=ganti-secret-acak-panjang      # opsional, ada default dev
ACCESS_TOKEN_MINUTES=720                  # opsional
CORS_ORIGINS=*                            # opsional
```

Seeder membuat:

| Akun | Email | Password |
| --- | --- | --- |
| Admin | admin@uinjkt.ac.id | Admin123! |
| Mahasiswa | mahasiswa@uinjkt.ac.id | Mahasiswa123! |

## Struktur

```text
backend/
├── app/
│   ├── main.py        # aplikasi FastAPI, error handler, mount router
│   ├── config.py      # baca .env, batas upload, CORS
│   ├── db.py          # klien Turso (query/execute/batch, parameter binding)
│   ├── schema.py      # DDL semua tabel sesuai PRD bagian 10
│   ├── schemas.py     # validasi Pydantic
│   ├── security.py    # bcrypt, JWT, dependency role, cek kepemilikan
│   ├── routers/       # auth, profile, achievements, organizations,
│   │                  # trainings, admin, public, notifications
│   └── services/      # helper (slug, pagination, filter, notif, log), upload
├── scripts/seed.py
├── uploads/           # profiles, achievements, organizations, trainings
├── requirements.txt
└── .env
```

## Peta endpoint

| Fitur (PRD) | Endpoint |
| --- | --- |
| Register / login / sesi (FR-AUTH) | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Profil (FR-PRO) | `GET/PUT /api/profile`, `POST /api/profile/photo`, `POST /api/profile/cv` |
| Prestasi (FR-ACH) | `GET/POST /api/achievements`, `GET/PUT/DELETE /api/achievements/{id}` |
| Dokumen prestasi | `POST /api/achievements/{id}/documents`, `DELETE .../documents/{doc_id}`, `GET /api/achievements/documents/{doc_id}/file` |
| Organisasi (FR-ORG) | `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}`, `POST /{id}/document` |
| Pelatihan (FR-TRN) | `GET/POST /api/trainings`, `GET/PUT/DELETE /api/trainings/{id}`, `POST /{id}/certificate` |
| Verifikasi (FR-VER) | `GET /api/admin/submissions`, `GET /api/admin/submissions/{kind}/{id}`, `POST .../review`, `DELETE .../{id}` |
| Notifikasi (FR-NOT) | `GET /api/notifications`, `PATCH /api/notifications/{id}`, `POST /api/notifications/read-all` |
| Portofolio publik (FR-PORT) | `GET /api/portfolio`, `GET /api/portfolio/{slug\|nim}`, `GET /api/portfolio/{slug}/qr?base_url=...` |
| Dashboard & statistik (§7.9) | `GET /api/dashboard/student`, `GET /api/admin/stats` |
| Laporan & log (FR-REP) | `GET /api/admin/students`, `GET /api/admin/activity-logs` |
| Laporan & ekspor | `GET /api/admin/reports/achievements`, `GET /api/admin/reports/achievements.csv` |
| File privat | `GET /api/achievements/documents/{id}/file`, `GET /api/files/admin/{kind}/{id}`, `GET /api/files/{folder}/{file}` (butuh token) |
| Kesehatan | `GET /api/health` |

`kind` pada verifikasi: `achievement`, `organization`, `training`.

## Aturan bisnis yang sudah diterapkan

- Prestasi/organisasi/pelatihan baru otomatis `verification_status = 'pending'`.
- Edit data yang sudah diverifikasi akan mengembalikan status ke `pending` (ajukan ulang).
- Admin wajib mengisi `rejection_reason` saat menolak (422 bila kosong).
- Verifikasi menyimpan `verified_by` + `verified_at` dan mengirim notifikasi.
- Portofolio publik **hanya** menampilkan data `verified`; telepon/alamat hanya muncul bila `show_contact = true`.
- Endpoint mahasiswa menolak data milik pengguna lain (403); admin tidak dibatasi.
- Upload: hanya PDF/JPG/JPEG/PNG, maks 5 MB, dicek dari MIME **dan** magic bytes, nama file UUID.
- Semua query memakai parameter binding (`?`) — tidak ada string SQL yang disisipi input.

## Integrasi frontend (`index.html` + `script.js`)

Aktifkan CORS (`CORS_ORIGINS=*` cukup untuk demo) lalu ganti handler form yang
sekarang hanya mensimulasikan login:

```js
const API = 'http://localhost:8000';

async function api(path, options = {}, token = null) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { ...options, headers });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data?.detail?.[0]?.message || data?.detail || 'Gagal');
  return data;
}

document.getElementById('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const isSignup = document.querySelector('.tab.active')?.dataset.mode === 'signup';
  const payload = {
    email: document.getElementById('email').value,
    password: document.getElementById('password').value,
  };
  try {
    const result = isSignup
      ? await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            name: document.getElementById('name').value,
            nim: document.getElementById('nim').value,
          }),
        })
      : await api('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });

    localStorage.setItem('archievo_token', result.access_token);
    // FR-AUTH-04: arahkan berdasarkan role
    window.location.href = result.user.role === 'admin'
      ? '/admin/dashboard.html'
      : '/mahasiswa/dashboard.html';
  } catch (error) {
    alert(error.message);
  }
});
```

Contoh request lain:

```js
const token = localStorage.getItem('archievo_token');

// daftar prestasi dengan filter + pagination (FR-LST)
await api('/api/achievements?search=lomba&status=verified&page=1&per_page=10', {}, token);

// tambah prestasi
await api('/api/achievements', {
  method: 'POST',
  body: JSON.stringify({
    title: 'Juara 1 Hackathon', category: 'Kompetisi',
    competition_level: 'Nasional', organizer: 'Kemendikbud',
    achievement_date: '2024-05-12', rank: 'Juara 1', location: 'Jakarta',
  }),
}, token);

// upload bukti (FormData, jangan set Content-Type manual)
const form = new FormData();
form.append('file', fileInput.files[0]);
await api(`/api/achievements/${id}/documents?document_type=certificate`,
  { method: 'POST', body: form }, token);
```

## Catatan keamanan untuk demo kampus

- `localStorage` dipakai di contoh agar sederhana. Untuk produksi, simpan sesi di cookie `HttpOnly; Secure; SameSite=Lax` sehingga token tidak bisa dibaca JavaScript.
- Jangan commit `.env` (token Turso bersifat rahasia). Tambahkan `backend/.env` dan `backend/uploads/*` ke `.gitignore`.
- Ganti `JWT_SECRET` dan password akun hasil seeder sebelum presentasi.
- File upload disajikan lewat `/uploads/{folder}/{filename}` dengan nama UUID; tidak ada direktori listing.
