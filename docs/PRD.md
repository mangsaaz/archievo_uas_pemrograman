# Archievo — Product Requirements Document

**Versi:** 1.1  
**Status:** Implementasi dan evaluasi codebase  
**Platform:** Web application  
**Konteks:** Tugas UAS Fakultas Sains dan Teknologi

## 1. Ringkasan

Archievo adalah sistem portofolio mahasiswa untuk mencatat prestasi, pengalaman organisasi, pelatihan/seminar, dan dokumen pendukung. Data yang diajukan mahasiswa dapat ditinjau admin. Hanya data terverifikasi yang ditampilkan pada portofolio publik.

Alur utama:

```text
Register/login → lengkapi profil → tambah data dan bukti
→ admin memverifikasi/menolak → notifikasi
→ data terverifikasi tampil di portofolio publik
```

## 2. Pengguna dan hak akses

| Peran | Kemampuan utama |
|---|---|
| Mahasiswa | Mengelola profil, prestasi, organisasi, pelatihan/seminar, dokumen, notifikasi, dan portofolio sendiri |
| Admin | Melihat statistik, meninjau pengajuan, memverifikasi/menolak, mengelola laporan, melihat data mahasiswa, dan membaca activity log |
| Publik | Melihat portofolio mahasiswa yang dibuka melalui URL publik; hanya data terverifikasi yang ditampilkan |

Registrasi hanya membuat akun mahasiswa. Akun admin disediakan melalui seeder/database.

## 3. Ruang lingkup fitur

### 3.1 Autentikasi

- Register mahasiswa dengan nama, email, NIM, program studi, angkatan, dan password.
- Login/logout dan endpoint sesi saat ini.
- JWT dengan password bcrypt.
- Redirect berdasarkan role.
- Proteksi endpoint berdasarkan role dan kepemilikan data.
- Lupa/reset password melalui token satu kali dan email SMTP jika konfigurasi SMTP tersedia.

### 3.2 Profil mahasiswa

- Identitas, NIM, email, program studi, fakultas, angkatan, telepon, alamat, dan bio.
- Foto profil dan CV.
- Kontak/link eksternal.
- Pengaturan bahasa dan visibilitas kontak/portofolio.
- Indikator kelengkapan profil.

### 3.3 Data portofolio

Jenis data:

- **Prestasi:** judul, deskripsi, kategori, tingkat, penyelenggara, tanggal/tahun, peringkat, lokasi, dan beberapa dokumen.
- **Organisasi:** nama organisasi, posisi, periode, deskripsi, dan satu dokumen pendukung.
- **Pelatihan/seminar:** judul, jenis, penyelenggara, tanggal, durasi, deskripsi, dan satu sertifikat.

Semua data yang diajukan memiliki status `pending`, `verified`, atau `rejected`. Edit data terverifikasi mengajukan ulang data ke status `pending`.

### 3.4 Verifikasi admin

Admin dapat:

- Melihat pengajuan prestasi, organisasi, dan pelatihan.
- Memfilter berdasarkan jenis dan status serta melakukan pencarian/pagination.
- Melihat detail mahasiswa dan dokumen.
- Memverifikasi atau menolak dengan alasan wajib.
- Menghapus data yang tidak valid.
- Memicu notifikasi mahasiswa dan activity log.

### 3.5 Portofolio publik

- URL berdasarkan slug atau NIM.
- Profil, bio, statistik, kontak yang diizinkan, prestasi, organisasi, dan pelatihan.
- Hanya data `verified` yang ditampilkan sebagai data publik.
- Bagikan/salin tautan, QR Code, dan tampilan cetak/simpan PDF melalui dialog print browser.

### 3.6 Dashboard, laporan, dan notifikasi

- Dashboard mahasiswa dengan statistik dan aktivitas terbaru.
- Dashboard admin dengan statistik, distribusi kategori/tahun/program studi, ranking, pending submissions, dan aktivitas terbaru.
- Daftar mahasiswa, laporan, filter, pagination, dan ekspor CSV/XLSX pada endpoint yang tersedia.
- Notifikasi status verifikasi dengan penanda dibaca/belum dibaca.
- Activity log untuk aksi penting.
- Language switcher Indonesia/Inggris yang saat ini paling lengkap pada landing/auth dan dashboard mahasiswa/admin melalui `i18n.js`.

## 4. Validasi dan keamanan

- Format upload: PDF, JPG/JPEG, PNG.
- Batas upload: 5 MB per file.
- Validasi MIME dan signature file, bukan ekstensi saja.
- Nama file internal dibuat unik.
- File disimpan sebagai BLOB di Turso; folder lokal hanya dipakai untuk migrasi file lama.
- Dokumen privat membutuhkan autentikasi; foto profil/asset publik memiliki endpoint publik terbatas.
- Query database menggunakan parameter binding.
- JWT secret, token database, dan SMTP credential hanya berada di `backend/.env`.
- CORS dikonfigurasi melalui environment variable.

## 5. Kriteria penerimaan

1. Mahasiswa dapat register, login, dan masuk ke dashboard sesuai role.
2. Mahasiswa hanya dapat mengubah data miliknya.
3. Data baru berstatus `pending`.
4. Admin dapat meninjau, memverifikasi, atau menolak data.
5. Penolakan tanpa alasan ditolak oleh backend.
6. Perubahan status membuat notifikasi.
7. Portofolio publik hanya menampilkan data terverifikasi.
8. File invalid atau berukuran lebih dari 5 MB ditolak.
9. Dashboard, filter, pagination, laporan, dan ekspor menghasilkan data yang konsisten.
10. Frontend berjalan melalui HTTP dan dapat berkomunikasi dengan API backend.

## 6. Di luar ruang lingkup versi ini

- Aplikasi mobile native.
- Integrasi SIAKAD.
- Ranking akademik resmi.
- Real-time WebSocket.
- Penyimpanan object storage eksternal.
- PDF server-side kompleks; versi saat ini menggunakan print dialog browser.

## 7. Arsitektur aktual

```text
frontend/  → HTML, CSS, JavaScript vanilla, assets
backend/   → FastAPI, Turso/libSQL HTTP pipeline, JWT, upload service
serve.py   → development server untuk frontend di port 5500
docs/      → dokumentasi proyek
```

Teknologi aktual adalah **HTML/CSS/JavaScript vanilla**, bukan React/Tailwind. Backend menggunakan FastAPI dan Turso/libSQL.
