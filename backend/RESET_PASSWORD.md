
### Reset password melalui email

Atur variabel berikut di `backend/.env`, lalu restart backend:

```env
FRONTEND_URL=http://localhost:5500
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=akun@example.com
SMTP_PASSWORD=password-aplikasi
SMTP_FROM=akun@example.com
```

`FRONTEND_URL` adalah URL direktori frontend (tanpa `/index.html`); gunakan alamat HTTPS pada deployment. SMTP harus mendukung STARTTLS. Tautan reset berlaku 30 menit dan hanya dapat digunakan sekali. Tanpa konfigurasi SMTP, permintaan reset akan menampilkan pesan bahwa layanan belum dikonfigurasi.
