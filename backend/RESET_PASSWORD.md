# Panduan env fitur lupa password

Fitur ini mengirim link reset melalui Gmail SMTP. Untuk lokal, jalankan frontend di port 5500.

## 1. Buat `backend/.env`

Jika file belum ada, salin file env proyek atau buat file baru di folder `backend/`.
Jangan commit file ini.

## 2. Isi variabel reset password

```env
# URL frontend yang dibuka user; tanpa /index.html
FRONTEND_URL=http://localhost:5500

# Konfigurasi SMTP Gmail (nilainya tetap)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587

# Akun Gmail khusus pengirim email
SMTP_USER=archievo.project@gmail.com
SMTP_FROM=archievo.project@gmail.com

# App Password Google, bukan password Gmail biasa.
# Boleh ditulis tanpa spasi.
SMTP_PASSWORD=abcdefghijklmnop
```

`SMTP_USER` dan `SMTP_FROM` biasanya sama. `SMTP_PASSWORD` didapat dari Google
Account > Security > 2-Step Verification > App passwords. Jika menu App passwords
belum muncul, aktifkan 2-Step Verification terlebih dahulu.

`FRONTEND_URL` berubah saat deploy, misalnya:

```env
FRONTEND_URL=https://username.github.io/archievo
```

## 3. Restart backend

Konfigurasi dibaca saat aplikasi mulai, jadi backend wajib direstart setelah `.env`
diubah:

```bash
uvicorn app.main:app --app-dir backend --reload --port 8000
```

Skema tabel `password_reset_tokens` dibuat otomatis saat backend mulai.

## 4. Uji

1. Buka `http://localhost:5500`.
2. Isi email akun yang terdaftar.
3. Klik **Lupa password?**.
4. Periksa inbox dan folder Spam.
5. Buka link email, lalu simpan password baru.

Token berlaku 30 menit dan hanya dapat digunakan satu kali.

## Catatan keamanan

- Jangan memakai password Gmail biasa; gunakan Google App Password.
- Jangan membagikan atau commit `backend/.env`.
- Jangan menaruh `DATABASE_TOKEN`, `SMTP_PASSWORD`, atau `JWT_SECRET` di frontend.
- Gmail SMTP gratis untuk kebutuhan kecil/demo, tetapi memiliki batas pengiriman.
- Jika SMTP belum diisi, endpoint reset mengembalikan error konfigurasi dan email tidak dikirim.
