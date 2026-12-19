# Checkpoint — Kesesuaian fitur utama dengan spesifikasi UAS

Pemeriksaan difokuskan pada **Bagian 4.a Fitur Utama (a–l)** dalam `UAS Genap - 5.pdf`, dibandingkan dengan implementasi yang terlihat pada codebase. Status menunjukkan pemeriksaan kode, bukan jaminan seluruh alur sudah diuji secara manual.

**Legenda:** ✅ Terpenuhi · ⚠️ Sebagian / perlu catatan · ❌ Belum ditemukan

| No. | Fitur wajib (PDF) | Status | Implementasi / pemetaan kode | Catatan kesesuaian |
|---|---|---|---|---|
| 1 | Login dan register pengguna sesuai hak akses | ✅ | `backend/app/routers/auth.py`, `backend/app/security.py` | Register/login tersedia; otorisasi role Admin dan Mahasiswa ditegakkan di backend. |
| 2 | CRUD profil mahasiswa: identitas, prodi, foto, informasi pribadi | ✅ | `backend/app/routers/students.py`; antarmuka `mahasiswa.js` | Profil dapat dibaca dan diperbarui, termasuk identitas, program studi, foto, dan informasi pribadi. Untuk konteks pengelolaan profil, penghapusan atau pengosongan seluruh profil tidak disyaratkan; data profil dikelola melalui baca dan ubah. |
| 3 | CRUD prestasi: nama, kategori, tingkat kompetisi, penyelenggara, tahun, peringkat | ✅ | `backend/app/routers/achievements.py`; `mahasiswa.js`; `backend/app/schemas.py` | Endpoint daftar/tambah/detail/ubah/hapus tersedia dan form memuat data utama prestasi. |
| 4 | Upload dokumen sertifikat/piagam PDF, JPG, PNG | ✅ | `backend/app/routers/achievements.py`; `backend/app/services/uploads.py`; `backend/app/config.py` | Batas **5 MB per berkas** (`max_upload_bytes`), format PDF/JPG/JPEG/PNG divalidasi lewat MIME dan signature isi file. PDF **multi-halaman diterima** sebagai satu berkas; jumlah halaman tidak dibatasi. Prestasi mendukung beberapa berkas sekaligus, sedangkan organisasi dan pelatihan menyimpan satu berkas (unggah baru menggantikan yang lama). |
| 5 | Pengelompokan prestasi: akademik, nonakademik, penelitian, kompetisi, organisasi, pelatihan, pengabdian masyarakat | ✅ | `mahasiswa.js` dan `admin.js` (daftar `CATEGORIES`) | Semua kategori yang disebut PDF tersedia sebagai pilihan, ditambah “Lainnya”. Organisasi serta pelatihan/seminar juga memiliki modul pengalaman mandiri. Data pengalaman tersebut tidak otomatis menjadi prestasi; prestasi tetap dicatat terpisah oleh mahasiswa bila ada pencapaian yang ingin diajukan. |
| 6 | Pengelolaan pengalaman organisasi: nama, jabatan, periode, deskripsi | ✅ | `backend/app/routers/organizations.py`; `mahasiswa.js` | CRUD pengalaman organisasi tersedia. |
| 7 | Pengelolaan pelatihan/seminar: nama, penyelenggara, tanggal, sertifikat | ✅ | `backend/app/routers/trainings.py`; `mahasiswa.js` | CRUD pelatihan/seminar dan unggah sertifikat tersedia. |
| 8 | Verifikasi admin dengan status menunggu, terverifikasi, atau ditolak | ✅ | `backend/app/routers/admin.py`; `backend/app/schemas.py`; `backend/app/services/helpers.py` | Admin dapat meninjau pengajuan; status backend mencakup `pending`, `verified`, `rejected`. Ada notifikasi perubahan status. Modal verifikasi kini menampilkan dan dapat membuka dokumen prestasi, organisasi, maupun pelatihan. |
| 9 | Pencarian prestasi berdasarkan nama, NIM, kategori, tahun, atau kata kunci | ⚠️ | `backend/app/routers/achievements.py`; `backend/app/services/helpers.py`; `admin.js`; `mahasiswa.js`; `backend/app/routers/reports.py` | Pencarian prestasi memakai judul, penyelenggara, dan deskripsi; filter kategori/status tersedia pada daftar terkait dan filter tahun tersedia pada laporan. Pencarian prestasi berdasarkan NIM belum ditemukan sebagai kriteria pencarian. |
| 10 | Portofolio digital berisi profil dan pencapaian terstruktur | ✅ | `backend/app/routers/public.py`; `portfolio.html`; `portfolio.js` | Portofolio publik menyajikan profil, prestasi terverifikasi, organisasi, dan pelatihan secara terstruktur. |
| 11 | Hak akses minimal Admin dan Mahasiswa | ✅ | `backend/app/security.py`; router backend | Terdapat pemeriksaan role Admin/Mahasiswa pada endpoint yang memerlukan pembatasan. |
| 12 | Language Switcher Indonesia/Inggris | ⚠️ | `index.html`; `script.js` | Switcher/terjemahan ditemukan pada landing/login. Belum ditemukan dukungan switcher menyeluruh di dashboard mahasiswa, dashboard admin, dan portofolio. |

## Kesimpulan

Dari 12 butir fitur utama, **10 terindikasi terpenuhi**, **2 sebagian**, dan **tidak ada yang sepenuhnya belum ditemukan**. Butir sebagian adalah pencarian prestasi berdasarkan NIM dan cakupan Language Switcher yang belum menyeluruh.

### Prioritas tindak lanjut

1. Jika kriteria penilaian mengharuskan pencarian berdasarkan NIM, tambahkan pencarian/penyaringan NIM ke daftar prestasi yang sesuai.
2. Perluas Language Switcher ke seluruh halaman aplikasi atau dokumentasikan secara eksplisit cakupan bahasa yang didukung.
3. Pertahankan pemisahan **Prestasi** dan **Pengalaman**: organisasi/pelatihan/seminar yang dicatat sebagai pengalaman tidak otomatis tersalin menjadi prestasi. Kategori Organisasi/Pelatihan pada modul prestasi digunakan hanya bila mahasiswa secara terpisah mencatat suatu pencapaian.

## Progres — Pengujian unggah berkas dan perbaikan tampilan

Fokus: fitur upload pada prestasi, organisasi, pelatihan/seminar, serta foto dan CV profil.

### Hasil pengujian API

| Jalur unggah | Format diuji | Hasil |
|---|---|---|
| Prestasi `/api/achievements/{id}/documents` | PDF 2 halaman, PNG, JPG | ✅ 201, tersimpan dan muncul di array `documents` |
| Organisasi `/api/organizations/{id}/document` | PDF, PNG | ✅ 200, `document_file` tersimpan |
| Pelatihan `/api/trainings/{id}/certificate` | JPG, PDF | ✅ 200, `certificate_file` tersimpan |
| Foto profil `/api/profile/photo` | PNG, JPG; PDF ditolak | ✅ 200 / 400 sesuai aturan |
| CV `/api/profile/cv` | PDF; JPG ditolak | ✅ 200 / 400 sesuai aturan |
| Kasus invalid | 6 MB, `.txt`, PDF palsu, berkas kosong | ✅ 400 dengan pesan yang sesuai |

Pesan penolakan yang terbukti: `Ukuran file maksimum 5 MB.`, `Format file harus PDF, JPG, JPEG, atau PNG.`, `Isi file tidak sesuai dengan tipe yang diklaim (validasi MIME gagal).`, `File kosong.`

### Masalah yang ditemukan

1. Baris tabel **Prestasi, Organisasi, dan Pelatihan tidak merender nama berkas** walaupun API sudah mengirim `documents`, `document_file`, dan `certificate_file`. Akibatnya berkas terlihat “hilang” setelah di-assign.
2. Form **Edit** tidak menampilkan berkas yang sudah terlampir.
3. Modal verifikasi **admin** selalu menampilkan “Tidak ada dokumen” untuk organisasi dan pelatihan, karena backend hanya mengisi `documents` untuk prestasi.
4. Berkas privat memerlukan header `Authorization`, sehingga tidak bisa dibuka dengan `<a href>` biasa (respons 401/403).

### Perubahan yang diterapkan

- `mahasiswa.js`: baris tabel menampilkan nama berkas yang bisa diklik atau label “Belum ada bukti/dokumen/sertifikat terunggah”; form edit menampilkan berkas terlampir; prestasi dapat menghapus berkas dari modal; helper `openPrivateFile` + `bindAttachments` membuka berkas lewat `fetch` + blob dengan token; toast sukses menyebut nama/jumlah berkas.
- `backend/app/routers/admin.py`: detail submission organisasi dan pelatihan kini mengisi `documents` agar modal verifikasi menampilkan dan dapat membuka berkasnya.
- `admin.js`: ukuran berkas tidak lagi tampil “0 KB” bila metadata ukuran tidak tersedia.
- `dashboard.css`: tambahan kecil `.file-link` dan `.file-list`.

### Verifikasi

- `node --check mahasiswa.js` dan `node --check admin.js` lolos; `python -m py_compile backend/app/routers/admin.py` lolos.
- Harness yang mengeksekusi fungsi `achievementRow`, `organizationRow`, dan `trainingRow` asli: 5/5 pemeriksaan lolos (nama berkas tampil, tombol `data-doc`/`data-file-url` terbentuk, label kosong muncul saat tidak ada berkas).
- Jalur buka berkas `GET /api/achievements/documents/{id}/file` → `GET /api/files/achievements/{stored}` mengembalikan `200 application/pdf`.
- Data uji (prestasi, organisasi, pelatihan) sudah dihapus kembali; backend dijalankan ulang dengan `--reload` agar perubahan aktif.

### Catatan lanjutan

- Foto akun demo `mahasiswa@uinjkt.ac.id` ter-replace oleh berkas uji 1×1 saat pengujian foto profil (endpoint ini mengganti, bukan menambah); perlu unggah ulang foto asli.
- Organisasi dan pelatihan hanya mendukung **ganti berkas**, belum ada tombol hapus berkas tanpa menghapus data.
- Prestasi mendukung hapus berkas, tetapi belum ada penggantian langsung tanpa hapus-lalu-unggah.
- Interaksi klik di browser belum dijalankan headless; verifikasi dilakukan lewat API dan render HTML fungsi tabel.

## Batas pemeriksaan

Pemetaan dilakukan dengan membaca spesifikasi PDF dan sumber frontend/backend. Alur unggah sudah diuji lewat HTTP langsung ke backend (lihat bagian Progres di bawah), tetapi interaksi klik di browser belum dijalankan headless sehingga perilaku render/handler hanya diverifikasi secara statis dan lewat harness fungsi tabel. Fitur bonus pada Bagian 4.b dan keluaran tutorial DOC/PDF pada Bagian 5 tidak termasuk tabel ini karena permintaan berfokus pada fitur utama.
