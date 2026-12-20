# Archievo Frontend

## 1. Ringkasan

Frontend Archievo adalah aplikasi web vanilla HTML/CSS/JavaScript. Frontend berkomunikasi dengan REST API FastAPI melalui `fetch` dan menyimpan sesi JWT di `localStorage` untuk kebutuhan aplikasi/demo.

## 2. Struktur

```text
frontend/
├── index.html              # landing page, login, register
├── mahasiswa.html          # dashboard mahasiswa
├── admin.html              # dashboard admin
├── portfolio.html          # portofolio publik
├── reset-password.html     # form reset password
├── js/
│   ├── api-client.js       # API client, auth, guard, helper UI umum
│   ├── script.js           # landing page dan auth
│   ├── mahasiswa.js        # dashboard mahasiswa dan CRUD data
│   ├── admin.js            # panel admin, verifikasi, laporan, statistik
│   ├── portfolio.js        # portofolio publik
│   ├── reset-password.js   # submit reset password
│   └── i18n.js             # terjemahan dashboard
├── css/
│   ├── styles.css         # landing/auth/reset
│   └── dashboard.css      # dashboard mahasiswa dan admin
└── assets/
    ├── images/
    └── logos/
```

## 3. Menjalankan frontend

Dari root proyek:

```powershell
.venv\Scripts\Activate.ps1
python serve.py 5500
```

Buka:

```text
http://localhost:5500/
```

`serve.py` menyajikan folder `frontend/` sebagai root HTTP dan menambahkan header no-cache untuk development. Jangan membuka HTML melalui `file://`.

## 4. Halaman

| Halaman | Fungsi |
|---|---|
| `index.html` | Landing page, login, register, lupa password |
| `mahasiswa.html` | Profil, prestasi, organisasi, pelatihan, portofolio, notifikasi, pengaturan |
| `admin.html` | Dashboard, verifikasi, mahasiswa, laporan, aktivitas, pengaturan |
| `portfolio.html?u=<slug>` | Portofolio publik mahasiswa |
| `reset-password.html#token=<token>` | Menetapkan password baru |

## 5. Integrasi API

`frontend/js/api-client.js` menggunakan:

```javascript
const API_BASE = global.ARCHIEVO_API || 'http://localhost:8000';
```

Perubahan environment API dapat dilakukan sebelum script dimuat:

```html
<script>window.ARCHIEVO_API = 'https://api.example.com';</script>
<script src="js/api-client.js"></script>
```

Token dan user disimpan dengan key:

```text
archievo_token
archievo_user
```

Jangan menaruh credential Turso, JWT secret, atau SMTP password di frontend.

## 6. Pola autentikasi

- `guard('student')` melindungi halaman mahasiswa.
- `guard('admin')` melindungi halaman admin.
- API client otomatis menambahkan `Authorization: Bearer <token>`.
- Respons 401 membersihkan sesi dan mengarahkan ke `index.html`.
- Dokumen privat dibuka melalui `fetch` dengan token lalu dibuat sebagai Blob URL, bukan melalui link anonim.

## 7. Fitur utama

### Landing/auth

- Login dan register mahasiswa.
- Switch bahasa pada landing/auth.
- Link lupa password.
- Validasi form dan pesan error.

### Mahasiswa

- Dashboard statistik.
- Kelola profil, foto, CV, dan kontak.
- CRUD prestasi dengan beberapa dokumen.
- CRUD organisasi dengan dokumen.
- CRUD pelatihan/seminar dengan sertifikat.
- Melihat status verifikasi dan alasan penolakan.
- Notifikasi.
- Preview dan buka portofolio publik.

### Admin

- Statistik dan ranking.
- Verifikasi prestasi, organisasi, dan pelatihan.
- Pencarian/filter/pagination.
- Data mahasiswa.
- Laporan, edit/hapus data admin, dan ekspor.
- Activity log.

### Portofolio publik

- Menampilkan profil dan data terverifikasi.
- Bagikan tautan.
- QR Code dari API.
- Print/save as PDF melalui browser.

## 8. Aturan path asset

HTML memuat CSS/JS menggunakan path relatif dari folder `frontend/`:

```html
<link rel="stylesheet" href="css/styles.css">
<script src="js/api-client.js"></script>
<img src="assets/images/LOGO_FST.jpeg">
```

CSS memuat gambar menggunakan path relatif dari `frontend/css/`:

```css
background-image: url('../assets/images/background-landingpage1.jpg');
```

## 9. Pengujian manual minimum

1. Buka `http://localhost:5500/`.
2. Login akun demo.
3. Pastikan redirect sesuai role.
4. Tambah data prestasi/organisasi/pelatihan.
5. Uji upload file valid dan invalid.
6. Login admin dan verifikasi/tolak pengajuan.
7. Login mahasiswa dan cek notifikasi.
8. Buka portofolio publik dan pastikan hanya data verified tampil.
9. Uji reset password bila SMTP telah dikonfigurasi.
10. Uji tampilan desktop dan mobile.
