# Gambar 1.1 — Arsitektur Aplikasi Archievo

Arsitektur Archievo adalah **client–server tiga lapis**:

1. **Browser / Frontend** — halaman HTML/CSS/JavaScript di folder `frontend/`, disajikan `serve.py` pada port `5500`.
2. **Backend / FastAPI** — REST API berformat JSON pada port `8000` dengan autentikasi JWT, hash bcrypt, validasi Pydantic, otorisasi role, dan layanan upload.
3. **Database / Turso (libSQL)** — 14 tabel relasional dan penyimpanan berkas unggahan sebagai BLOB pada tabel `file_blobs`.

## Diagram

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Segoe UI, Arial, sans-serif","fontSize":"18px","lineColor":"#475569","textColor":"#172033"},"flowchart":{"curve":"basis","htmlLabels":true,"useMaxWidth":false,"nodeSpacing":45,"rankSpacing":55,"padding":18,"wrappingWidth":760}}}%%
flowchart TB
    subgraph BROWSER["BROWSER — FRONTEND · port 5500"]
        direction TB
        B1["<b>Halaman HTML</b> — index · mahasiswa · admin · portfolio · reset-password"]
        B2["<b>HTML5 + CSS3 + JavaScript vanilla (ES6)</b><br/>api-client.js: Fetch API · JWT di localStorage · guard role · i18n"]
        B3["<b>serve.py</b> — server statis frontend tanpa cache (development)"]
    end

    subgraph BACKEND["BACKEND — FASTAPI + UVICORN · port 8000"]
        direction TB
        S1["<b>Middleware & validasi</b><br/>CORS · Pydantic request/response · error handler JSON"]
        S2["<b>Security</b><br/>JWT (python-jose) · bcrypt · require_admin / require_student · cek kepemilikan data"]
        S3["<b>Routers REST API</b><br/>auth · students · achievements · organizations · trainings<br/>admin · reports · notifications · portfolio · files"]
        S4["<b>Services</b><br/>uploads · password_reset · documentation · helpers (slug, notifikasi, activity log)"]
    end

    subgraph DATABASE["DATABASE — TURSO / libSQL"]
        direction TB
        D1["<b>14 tabel relasional</b><br/>users · student_profiles · achievements · organizations · trainings<br/>achievement_documents · documentation_files · notifications · activity_logs<br/>password_reset_tokens · admin_favorites · portfolio_favorites"]
        D2["<b>file_blobs</b> — isi berkas unggahan sebagai BLOB (PDF · JPG · PNG)"]
    end

    SMTP["SMTP Gmail (opsional)<br/>email reset password"]

    BROWSER -->|"① HTTP Request REST / JSON<br/>Authorization: Bearer &lt;JWT&gt;"| BACKEND
    BACKEND -->|"② Response JSON + header CORS<br/>data / pesan error"| BROWSER
    BACKEND -->|"③ Query / execute (parameter binding)"| DATABASE
    DATABASE -->|"④ Baris data / hasil query"| BACKEND
    BACKEND -.->|"kirim link reset password"| SMTP

    classDef browser fill:#FFF6E0,stroke:#D99A00,stroke-width:2px,color:#3B2F00;
    classDef backend fill:#EAF2FF,stroke:#2563EB,stroke-width:2px,color:#17324D;
    classDef database fill:#E8F7EE,stroke:#16A34A,stroke-width:2px,color:#166534;
    classDef ext fill:#F1F5F9,stroke:#64748B,stroke-width:1.5px,color:#172033;
    class B1,B2,B3 browser;
    class S1,S2,S3,S4 backend;
    class D1,D2 database;
    class SMTP ext;
```

## Keterangan alur

1. **Pengguna membuka aplikasi** melalui browser: `serve.py` menyajikan halaman statis dari folder `frontend/` pada `http://localhost:5500`.
2. **Frontend memanggil backend** melalui `frontend/js/api-client.js` dengan `API_BASE = global.ARCHIEVO_API || 'http://localhost:8000'`.
3. **Request REST API** dikirim menggunakan Fetch API dalam format JSON; token JWT dikirim pada header `Authorization: Bearer <token>`.
4. **Backend memproses request:** middleware CORS dan validasi request, verifikasi JWT dan role (`require_student`, `require_admin`, cek kepemilikan), lalu router menjalankan logika bisnis dibantu service.
5. **Backend mengakses Turso/libSQL** dengan query parameter binding; metadata disimpan pada tabel relasional dan isi berkas unggahan disimpan sebagai BLOB di `file_blobs`.
6. **Response JSON** dikembalikan ke browser beserta header CORS; frontend merender data atau menampilkan pesan error.
7. **Berkas publik** (foto profil) dapat diambil melalui `/uploads/{folder}/{filename}`; **dokumen privat** wajib melalui `/api/files/{folder}/{filename}` dengan token.
8. **Email reset password** dikirim melalui SMTP Gmail jika variabel SMTP pada `backend/.env` dikonfigurasi.

*Sumber: `serve.py`, `frontend/js/api-client.js`, `backend/app/main.py`, `backend/app/routers/`, `backend/app/services/`, `backend/app/security.py`, `backend/app/schema.py`.*
