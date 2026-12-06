# PRD: Achievo – Student Achievement & Portfolio System

**Versi:** 1.0 (Draft)\
**Status:** Untuk review\
**Platform:** Aplikasi web (React + FastAPI + Turso)\
**Konteks:** Tugas kampus – Fakultas Sains dan Teknologi (FST)

## 1. Ringkasan Produk

Achievo adalah aplikasi web yang membantu mahasiswa mengumpulkan seluruh prestasi, pengalaman organisasi, pelatihan, dan seminar dalam satu portofolio digital. Setiap data yang diajukan mahasiswa diverifikasi oleh admin berdasarkan dokumen bukti, sehingga portofolio yang dibagikan secara publik dapat dipercaya.

**Nama alternatif:** PrestasiKu, FST Portfolio, StudentVault, AchieveFST, MyPortofolio, SIPRESTASI.

**Konsep inti:** Mahasiswa mengumpulkan data dan bukti, admin memverifikasi, lalu portofolio terverifikasi dapat dibagikan melalui URL, QR Code, atau PDF.

## 2. Latar Belakang dan Masalah

- Data prestasi mahasiswa tersebar di berbagai tempat (folder pribadi, grup chat, arsip fakultas) dan sulit dikumpulkan.
- Tidak ada mekanisme verifikasi terpusat, sehingga klaim prestasi sulit dipercaya.
- Mahasiswa kesulitan menyusun portofolio profesional untuk keperluan beasiswa, magang, dan melamar kerja.
- Admin fakultas kesulitan membuat rekap dan laporan prestasi mahasiswa.

## 3. Tujuan dan Metrik Keberhasilan

### 3.1 Tujuan

1. Menyediakan satu tempat terpusat untuk mencatat prestasi, organisasi, dan pelatihan mahasiswa.
2. Menjamin keabsahan data melalui alur verifikasi admin.
3. Menghasilkan portofolio publik yang profesional dan mudah dibagikan.
4. Memudahkan admin memantau, memverifikasi, dan melaporkan data prestasi.

### 3.2 Metrik Keberhasilan

| Metrik | Target |
| --- | --- |
| Mahasiswa dapat menyelesaikan alur register sampai menambah prestasi | Kurang dari 5 menit |
| Admin dapat memverifikasi satu pengajuan | Kurang dari 1 menit |
| Semua fitur wajib berfungsi tanpa error saat demo | 100% |
| Halaman portofolio publik hanya menampilkan data terverifikasi | 100% |
| Seluruh teks UI tersedia dalam dua bahasa | 100% |

## 4. Target Pengguna dan Peran

| Peran | Deskripsi | Kebutuhan utama |
| --- | --- | --- |
| Mahasiswa | Pengguna utama yang mengelola data pribadinya | Mencatat prestasi, mengunggah bukti, memiliki portofolio yang bisa dibagikan |
| Admin | Staf fakultas/pengelola sistem | Memverifikasi data, melihat statistik, membuat laporan |

**Aturan akun:** Registrasi hanya tersedia untuk mahasiswa. Akun admin dibuat melalui database atau seeder.

## 5. Ruang Lingkup

### 5.1 Dalam Lingkup (In Scope)

- Autentikasi dan otorisasi berbasis role
- Manajemen profil mahasiswa
- CRUD prestasi, organisasi, pelatihan/seminar beserta upload dokumen
- Alur verifikasi admin (verifikasi/tolak dengan alasan)
- Notifikasi status verifikasi
- Portofolio publik, PDF portofolio, dan QR Code
- Dashboard statistik dan grafik (mahasiswa dan admin)
- Pencarian, filter, dan pagination
- Multi-bahasa (Indonesia dan Inggris)
- Activity log dan laporan dasar

### 5.2 Di Luar Lingkup (Out of Scope) untuk Versi Awal

- Bookmark portofolio
- Sistem ranking mahasiswa yang rumit
- Dokumentasi foto kegiatan yang kompleks (galeri multi-album)
- Aplikasi mobile native
- Integrasi dengan sistem akademik kampus (SIAKAD)

## 6. Alur Pengguna Utama

```
Mahasiswa registrasi
        ↓
Melengkapi profil
        ↓
Menambahkan prestasi/pengalaman
        ↓
Upload dokumen bukti
        ↓
Admin melakukan verifikasi
        ↓
Prestasi tampil di portofolio
        ↓
Portofolio dibagikan atau dicetak
```

**Alur verifikasi:**

1. Mahasiswa menambahkan data → status otomatis **Menunggu Verifikasi**.
2. Admin meninjau data dan dokumen (nama prestasi, nama mahasiswa, NIM, kategori, penyelenggara, tanggal, sertifikat, foto kegiatan).
3. Admin memilih:
   - **Verifikasi** → status **Terverifikasi**, mahasiswa menerima notifikasi.
   - **Tolak** → admin wajib mengisi alasan penolakan, status **Ditolak**, mahasiswa menerima notifikasi dan dapat memperbaiki data lalu mengajukan ulang.

## 7. Kebutuhan Fungsional

Prioritas: **P0** = wajib, **P1** = penting (bonus prioritas tinggi), **P2** = opsional.

### 7.1 Autentikasi dan Otorisasi

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-AUTH-01 | Mahasiswa dapat register dengan nama, email, NIM, dan password | P0 |
| FR-AUTH-02 | Pengguna dapat login dan logout | P0 |
| FR-AUTH-03 | Password disimpan dengan hashing | P0 |
| FR-AUTH-04 | Redirect dashboard berdasarkan role (Admin → Dashboard Admin, Mahasiswa → Dashboard Mahasiswa) | P0 |
| FR-AUTH-05 | Route dilindungi middleware berdasarkan role | P0 |

### 7.2 Profil Mahasiswa

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-PRO-01 | Mahasiswa dapat mengelola: nama lengkap, NIM, email, nomor telepon, program studi, fakultas, angkatan, foto profil, alamat, bio singkat | P0 |
| FR-PRO-02 | Mahasiswa dapat menambahkan tautan LinkedIn, GitHub, Instagram/website pribadi | P0 |
| FR-PRO-03 | Mahasiswa dapat menambahkan keahlian, bahasa yang dikuasai, motto, status mahasiswa, dan CV/resume | P1 |
| FR-PRO-04 | Sistem menampilkan progress kelengkapan profil dalam persen | P1 |

### 7.3 Prestasi

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-ACH-01 | Mahasiswa dapat menambah, melihat, mengubah, dan menghapus prestasi miliknya | P0 |
| FR-ACH-02 | Field: nama prestasi, deskripsi, kategori, tingkat kegiatan, penyelenggara, tanggal, tahun, peringkat/pencapaian, lokasi | P0 |
| FR-ACH-03 | Upload dokumen bukti dan foto kegiatan (lebih dari satu file per prestasi) | P0 |
| FR-ACH-04 | Status verifikasi: Menunggu, Terverifikasi, Ditolak | P0 |
| FR-ACH-05 | Prestasi yang ditolak dapat diedit dan diajukan ulang | P0 |
| FR-ACH-06 | Konfirmasi sebelum menghapus data | P0 |

**Kategori:** Akademik, Nonakademik, Penelitian, Kompetisi, Organisasi, Pelatihan, Pengabdian Masyarakat, Seminar, Lainnya.

**Tingkat kegiatan:** Internasional, Nasional, Regional, Provinsi, Kabupaten/Kota, Universitas, Fakultas, Program Studi.

### 7.4 Organisasi

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-ORG-01 | CRUD organisasi: nama organisasi, jabatan, periode mulai, periode selesai, deskripsi kontribusi | P0 |
| FR-ORG-02 | Upload foto atau dokumen pendukung | P0 |
| FR-ORG-03 | Status verifikasi disamakan dengan alur prestasi | P1 |

### 7.5 Pelatihan dan Seminar

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-TRN-01 | CRUD pelatihan: nama kegiatan, jenis, penyelenggara, tanggal, durasi, deskripsi | P0 |
| FR-TRN-02 | Upload sertifikat | P0 |
| FR-TRN-03 | Status verifikasi | P0 |

**Jenis kegiatan:** Pelatihan, Workshop, Seminar, Webinar, Kursus, Sertifikasi.

### 7.6 Portofolio Digital Publik

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-PORT-01 | Halaman publik per mahasiswa dengan URL `/portfolio/{slug}` atau `/portfolio/{NIM}` | P0 |
| FR-PORT-02 | Hanya data berstatus Terverifikasi yang tampil sebagai pencapaian publik | P0 |
| FR-PORT-03 | Konten: foto dan identitas, bio, statistik pencapaian, prestasi (timeline/card), organisasi, pelatihan, keahlian, tautan sosial | P0 |
| FR-PORT-04 | Tombol download portofolio dalam format PDF | P1 |
| FR-PORT-05 | QR Code yang mengarah ke URL portofolio publik | P1 |
| FR-PORT-06 | Tombol bagikan (salin tautan) | P1 |
| FR-PORT-07 | Halaman daftar mahasiswa/portofolio publik dengan pencarian | P1 |

### 7.7 Verifikasi Admin

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-VER-01 | Admin melihat daftar seluruh pengajuan (prestasi, organisasi, pelatihan) beserta statusnya | P0 |
| FR-VER-02 | Admin melihat detail pengajuan dan pratinjau dokumen | P0 |
| FR-VER-03 | Admin dapat memverifikasi atau menolak pengajuan | P0 |
| FR-VER-04 | Alasan penolakan wajib diisi saat menolak | P0 |
| FR-VER-05 | Sistem mencatat admin pemverifikasi dan waktu verifikasi | P0 |
| FR-VER-06 | Admin dapat menghapus data yang tidak valid | P0 |

### 7.8 Notifikasi

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-NOT-01 | Mahasiswa menerima notifikasi saat data diverifikasi atau ditolak | P1 |
| FR-NOT-02 | Halaman notifikasi dengan penanda sudah/belum dibaca | P1 |
| FR-NOT-03 | Indikator jumlah notifikasi belum dibaca di navigasi | P1 |

### 7.9 Dashboard dan Statistik

**Dashboard mahasiswa (P1):**

- Sapaan dan tombol cepat: Lihat Portofolio, Tambah Prestasi, Tambah Organisasi, Tambah Pelatihan
- Kartu statistik: Total Prestasi, Terverifikasi, Menunggu Verifikasi, Ditolak
- Progress kelengkapan profil
- Prestasi terbaru dan status verifikasi terbaru

**Dashboard admin (P1):**

- Kartu statistik: total mahasiswa, total prestasi, menunggu verifikasi, terverifikasi, ditolak
- Grafik: prestasi per kategori, prestasi per tahun, mahasiswa per program studi (Chart.js)
- Tabel verifikasi terbaru dengan tombol Review

### 7.10 Pencarian, Filter, dan Pagination

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-LST-01 | Pencarian berdasarkan nama prestasi | P0 |
| FR-LST-02 | Filter berdasarkan kategori, tahun, status, dan tingkat kegiatan | P0 |
| FR-LST-03 | Pagination pada seluruh daftar | P0 |
| FR-LST-04 | Tampilan tabel di desktop dan card di mobile | P1 |

### 7.11 Multi-Bahasa

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-LANG-01 | Language switcher Indonesia dan Inggris tersedia di seluruh halaman | P0 |
| FR-LANG-02 | Seluruh teks UI disimpan di file translation (`lang/id.json`, `lang/en.json`), tidak ditulis langsung di halaman | P0 |
| FR-LANG-03 | Pilihan bahasa tersimpan di session atau profil pengguna | P1 |

### 7.12 Laporan dan Activity Log (Admin)

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| FR-REP-01 | Admin dapat melihat daftar dan detail seluruh mahasiswa | P0 |
| FR-REP-02 | Laporan prestasi berdasarkan periode | P2 |
| FR-REP-03 | Export laporan ke Excel | P2 |
| FR-REP-04 | Activity log mencatat aksi penting (login, tambah, ubah, hapus, verifikasi, tolak) | P2 |

## 8. Validasi Upload File

- Format diizinkan: **PDF, JPG, JPEG, PNG**.
- Ukuran maksimum: **5 MB** per file.
- Nama file dibuat unik (acak/UUID).
- File disimpan per jenis dan per pengguna, contoh: `storage/profiles`, `storage/achievements`, `storage/organizations`, `storage/trainings`.
- Validasi berdasarkan MIME type, tidak hanya ekstensi.
- Pratinjau untuk gambar dan ikon untuk PDF.
- Dokumen bukti hanya dapat diakses oleh pemilik dan admin.

## 9. Keamanan dan Hak Akses

| Kemampuan | Mahasiswa | Admin | Publik |
| --- | :-: | :-: | :-: |
| Melihat dan mengubah data sendiri | Ya | – | – |
| Melihat data privat mahasiswa lain | Tidak | Ya | Tidak |
| Memverifikasi/menolak data | Tidak | Ya | Tidak |
| Menghapus data tidak valid | Hanya miliknya | Ya | Tidak |
| Melihat laporan dan statistik global | Tidak | Ya | Tidak |
| Melihat portofolio publik (data terverifikasi) | Ya | Ya | Ya |

**Perlindungan wajib:**

- Password di-hash (bcrypt/argon2)
- Validasi pada semua form (server-side)
- Proteksi CSRF
- Proteksi route berdasarkan role (middleware)
- Validasi kepemilikan data (ownership) pada setiap aksi edit/hapus
- Proteksi upload file
- Konfirmasi sebelum menghapus data
- Data kontak privat (telepon, alamat) tidak ditampilkan di portofolio publik, kecuali pengguna mengizinkannya

## 10. Rancangan Data

### 10.1 Tabel

| Tabel | Kolom utama |
| --- | --- |
| `users` | id, name, email, password, role, created\_at, updated\_at |
| `student_profiles` | id, user\_id, nim, full\_name, phone, study\_program, faculty, generation, photo, bio, address, linkedin\_url, github\_url, website\_url, timestamps |
| `achievements` | id, student\_id, title, description, category, competition\_level, organizer, achievement\_date, year, rank, location, verification\_status, rejection\_reason, verified\_by, verified\_at, timestamps |
| `achievement_documents` | id, achievement\_id, file\_name, file\_path, file\_type, document\_type, created\_at |
| `organizations` | id, student\_id, organization\_name, position, start\_date, end\_date, description, verification\_status, timestamps |
| `trainings` | id, student\_id, title, type, organizer, event\_date, duration, description, certificate\_file, verification\_status, timestamps |
| `notifications` | id, user\_id, title, message, type, is\_read, created\_at |
| `activity_logs` | id, user\_id, action, description, table\_name, record\_id, created\_at |

### 10.2 Relasi

- `users` 1 – 1 `student_profiles`
- `student_profiles` 1 – N `achievements`, `organizations`, `trainings`
- `achievements` 1 – N `achievement_documents`
- `users` 1 – N `notifications`, `activity_logs`

**Catatan:** `student_profiles` dipisahkan dari `users` agar struktur lebih rapi dan mudah dijelaskan dalam modul.

## 11. Rancangan Antarmuka

### 11.1 Navigasi

**Sidebar mahasiswa:** Dashboard, Profil Saya, Prestasi, Organisasi, Pelatihan, Portofolio Saya, Notifikasi, Pengaturan, Logout.

**Sidebar admin:** Dashboard, Data Mahasiswa, Data Prestasi, Verifikasi Dokumen, Organisasi, Pelatihan, Laporan, Aktivitas Sistem, Pengaturan, Logout.

### 11.2 Daftar Halaman

**Publik:** Landing page, Login, Register, Daftar portofolio mahasiswa, Detail portofolio publik, Tentang aplikasi.

**Mahasiswa:** Dashboard, Profil, Daftar/Tambah/Edit/Detail prestasi, Organisasi, Pelatihan, Portofolio, Notifikasi, Pengaturan.

**Admin:** Dashboard, Daftar mahasiswa, Detail mahasiswa, Daftar seluruh prestasi, Detail verifikasi, Data organisasi, Data pelatihan, Statistik, Laporan, Activity log.

### 11.3 Halaman Portofolio Publik

Desain dibuat berbeda dari dashboard agar terkesan seperti profil profesional. Susunan: header (foto, nama, program studi, bio, tombol Download PDF/Bagikan/QR Code) → statistik ringkas → tentang saya → prestasi dalam bentuk timeline → pengalaman organisasi → pelatihan dan seminar → keahlian dan tautan.

### 11.4 Palet Warna (Navy + Emerald)

| Peran | Warna | Kode |
| --- | --- | --- |
| Primary / Sidebar | Navy | #17324D |
| Tombol utama | Secondary Blue | #2563EB |
| Aksen | Emerald | #10B981 |
| Background | Abu-abu terang | #F8FAFC |
| Teks utama | Text Dark | #172033 |
| Teks sekunder | Text Muted | #64748B |
| Border | Border | #E2E8F0 |
| Status Terverifikasi | Success | #16A34A |
| Status Menunggu | Warning | #F59E0B |
| Status Ditolak | Danger | #DC2626 |

Alternatif: Indigo/Ungu (#4338CA, #6366F1, #8B5CF6) untuk kesan lebih modern dan tech-oriented.

## 12. Kebutuhan Non-Fungsional

| Aspek | Kebutuhan |
| --- | --- |
| Kinerja | Halaman utama termuat kurang dari 3 detik pada koneksi normal; daftar menggunakan pagination |
| Responsif | Tampilan nyaman di desktop, tablet, dan mobile (tabel menjadi card di mobile) |
| Keamanan | Sesuai bagian 9 |
| Usability | Form dengan pesan error yang jelas, konfirmasi aksi destruktif, status berwarna konsisten |
| Lokalisasi | Indonesia dan Inggris, termasuk format tanggal |
| Kompatibilitas | Browser modern (Chrome, Firefox, Edge, Safari versi terbaru) |
| Maintainability | Struktur modular (router, model, schema, service), migration dan seeder, kode terdokumentasi |
| Aksesibilitas | Kontras warna memadai, label form, teks alternatif gambar |

## 13. Rekomendasi Teknologi

| Komponen | Pilihan |
| --- | --- |
| Frontend | HTML, CSS, Tailwind CSS, React JS |
| Backend | Python, FastAPI |
| Database | Turso Cloud (libSQL) |
| Routing frontend (saran) | React Router |
| Komunikasi API (saran) | REST (JSON) dengan Axios atau fetch |
| ORM dan akses data (saran) | SQLAlchemy dengan driver libSQL, atau libsql-client |
| Autentikasi (saran) | JWT dengan hashing password bcrypt (passlib) |
| Validasi (saran) | Pydantic (bawaan FastAPI) |
| Multi-bahasa (saran) | react-i18next dengan file `id.json` dan `en.json` |
| Grafik (saran) | Chart.js (react-chartjs-2) |
| PDF (saran) | WeasyPrint atau ReportLab |
| QR Code (saran) | Pustaka Python `qrcode` |
| Export Excel (saran) | openpyxl |

**Struktur folder konsep:** `frontend/` (React + Tailwind: `src/pages`, `src/components`, `src/layouts`, `src/i18n`, `src/services`), `backend/` (FastAPI: `app/routers`, `app/models`, `app/schemas`, `app/services`, `app/core`, `app/middleware`), `backend/uploads/` untuk file unggahan, serta file `.env` untuk konfigurasi Turso (URL dan auth token).

## 14. Prioritas Pengembangan dan Roadmap

| Fase | Cakupan | Prioritas |
| --- | --- | --- |
| 1. Fondasi | Setup proyek, database, autentikasi, role, layout, language switcher | P0 |
| 2. Data inti | Profil, CRUD prestasi, organisasi, pelatihan, upload file | P0 |
| 3. Verifikasi | Alur verifikasi/tolak, alasan penolakan, status | P0 |
| 4. Portofolio | Halaman portofolio publik, filter, pencarian, pagination | P0–P1 |
| 5. Nilai tambah | Dashboard statistik, grafik, PDF, QR Code, notifikasi | P1 |
| 6. Opsional | Ranking, export Excel, laporan periode, activity log | P2 |
| 7. Finalisasi | Pengujian, perbaikan bug, dokumentasi, persiapan presentasi | – |

**Kombinasi bonus yang direkomendasikan:** dashboard statistik, grafik, PDF portofolio, QR Code, notifikasi, pagination, dan filter lengkap.

## 15. Kriteria Penerimaan (Acceptance Criteria)

1. Mahasiswa dapat register, login, dan diarahkan ke dashboard mahasiswa; admin diarahkan ke dashboard admin.
2. Mahasiswa hanya dapat melihat dan mengubah datanya sendiri; akses ke data mahasiswa lain ditolak.
3. Prestasi baru otomatis berstatus Menunggu Verifikasi.
4. Admin tidak dapat menolak tanpa mengisi alasan.
5. Mahasiswa menerima notifikasi setelah verifikasi atau penolakan.
6. Portofolio publik hanya menampilkan data Terverifikasi.
7. Upload file selain PDF/JPG/JPEG/PNG atau di atas 5 MB ditolak dengan pesan jelas.
8. PDF portofolio dapat diunduh dan QR Code mengarah ke URL portofolio yang benar.
9. Pencarian, filter, dan pagination berfungsi pada daftar prestasi.
10. Seluruh teks UI berganti bahasa saat language switcher digunakan.

## 16. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Cakupan fitur bonus terlalu besar | Tugas tidak selesai tepat waktu | Kerjakan hanya bonus prioritas tinggi; P2 opsional |
| Upload file berbahaya | Celah keamanan | Validasi MIME, batasi ukuran, nama file acak, simpan di luar akses langsung |
| Data portofolio publik bocor | Privasi pengguna | Tampilkan hanya data terverifikasi dan non-privat |
| Terjemahan tidak konsisten | UI bercampur bahasa | Wajib gunakan file translation sejak awal |
| Bug relasi database | Data tidak konsisten | Gunakan foreign key, migration, dan seeder data uji |

## 17. Pertanyaan Terbuka

1. Apakah dosen telah menetapkan teknologi atau framework tertentu?
2. Apakah URL portofolio memakai slug nama atau NIM? (NIM lebih mudah ditebak; slug lebih ramah privasi.)
3. Apakah mahasiswa dapat mengatur portofolio menjadi privat atau publik?
4. Apakah kategori dan tingkat kegiatan dikelola admin secara dinamis atau tetap (hardcode)?
5. Apakah organisasi dan pelatihan wajib diverifikasi seperti prestasi?
