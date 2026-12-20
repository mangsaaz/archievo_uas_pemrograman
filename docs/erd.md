# Entity Relationship Diagram (ERD) — Archievo

ERD Archievo terdiri dari **14 tabel** yang disimpan pada Turso/libSQL. Diagram di bawah dibuat berdasarkan skema aktual pada `backend/app/schema.py` dan Kamus Data pada Bab III Modul Tutorial Archievo.

- `PK` = Primary Key
- `FK` = Foreign Key
- `UK` = Unique Key
- Relasi bertanda garis putus-putus (`..`) merupakan relasi logis (berdasarkan jalur berkas atau pasangan `kind` + `record_id`), bukan foreign key fisik.

## Diagram ERD

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Segoe UI, Arial, sans-serif","fontSize":"17px","primaryColor":"#fff8de","primaryBorderColor":"#17324d","lineColor":"#475569","textColor":"#172033"},"er":{"diagramPadding":28,"minEntityWidth":190,"minEntityHeight":60,"entityPadding":12,"useMaxWidth":false}}}%%
erDiagram
    users {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password
        TEXT role
        TEXT language
        TEXT created_at
        TEXT updated_at
    }

    student_profiles {
        INTEGER id PK
        INTEGER user_id FK "UNIQUE"
        TEXT nim UK
        TEXT full_name
        TEXT slug UK
        TEXT phone
        TEXT study_program
        TEXT faculty
        INTEGER generation
        TEXT photo
        TEXT bio
        TEXT motto
        TEXT address
        TEXT linkedin_url
        TEXT github_url
        TEXT website_url
        TEXT instagram_url
        TEXT skills
        TEXT languages
        TEXT cv_file
        INTEGER is_public
        INTEGER show_contact
        TEXT created_at
        TEXT updated_at
    }

    profile_contacts {
        INTEGER id PK
        INTEGER user_id FK
        TEXT platform
        TEXT label
        TEXT value
        INTEGER sort_order
        TEXT created_at
        TEXT updated_at
    }

    achievements {
        INTEGER id PK
        INTEGER user_id FK
        TEXT title
        TEXT description
        TEXT category
        TEXT competition_level
        TEXT organizer
        TEXT achievement_date
        INTEGER year
        TEXT rank
        TEXT location
        TEXT verification_status
        TEXT rejection_reason
        INTEGER verified_by FK
        TEXT verified_at
        TEXT submitted_at
        TEXT created_at
        TEXT updated_at
    }

    achievement_documents {
        INTEGER id PK
        INTEGER achievement_id FK
        TEXT file_name
        TEXT file_path
        TEXT file_type
        INTEGER file_size
        TEXT document_type
        TEXT created_at
    }

    organizations {
        INTEGER id PK
        INTEGER user_id FK
        TEXT organization_name
        TEXT position
        TEXT start_date
        TEXT end_date
        TEXT description
        TEXT document_file
        TEXT verification_status
        TEXT rejection_reason
        INTEGER verified_by FK
        TEXT verified_at
        TEXT created_at
        TEXT updated_at
    }

    trainings {
        INTEGER id PK
        INTEGER user_id FK
        TEXT title
        TEXT type
        TEXT organizer
        TEXT event_date
        TEXT duration
        TEXT description
        TEXT certificate_file
        TEXT verification_status
        TEXT rejection_reason
        INTEGER verified_by FK
        TEXT verified_at
        TEXT created_at
        TEXT updated_at
    }

    documentation_files {
        INTEGER id PK
        TEXT kind
        INTEGER record_id
        INTEGER user_id FK
        TEXT file_name
        TEXT file_path
        TEXT file_type
        INTEGER file_size
        TEXT created_at
    }

    notifications {
        INTEGER id PK
        INTEGER user_id FK
        TEXT title
        TEXT message
        TEXT type
        INTEGER is_read
        TEXT created_at
    }

    password_reset_tokens {
        INTEGER id PK
        INTEGER user_id FK
        TEXT token_hash UK
        TEXT expires_at
        TEXT used_at
        TEXT created_at
    }

    activity_logs {
        INTEGER id PK
        INTEGER user_id FK
        TEXT role
        TEXT action
        TEXT description
        TEXT table_name
        INTEGER record_id
        TEXT before_data
        TEXT after_data
        TEXT changed_fields
        TEXT created_at
    }

    admin_favorites {
        INTEGER id PK
        INTEGER admin_id FK
        INTEGER student_id FK
        TEXT created_at
    }

    portfolio_favorites {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER target_user_id FK
        TEXT created_at
    }

    file_blobs {
        INTEGER id PK
        TEXT file_path UK
        TEXT file_name
        TEXT file_type
        INTEGER file_size
        BLOB data
        TEXT created_at
    }

    users ||--o| student_profiles : "1:0..1 profil"
    users ||--o{ profile_contacts : "1:N memiliki"
    users ||--o{ achievements : "1:N membuat"
    users ||--o{ organizations : "1:N membuat"
    users ||--o{ trainings : "1:N membuat"
    users ||--o{ notifications : "1:N menerima"
    users ||--o{ password_reset_tokens : "1:N memiliki"
    users ||--o{ activity_logs : "1:N melakukan"
    users ||--o{ admin_favorites : "1:N admin"
    users ||--o{ admin_favorites : "1:N mahasiswa"
    users ||--o{ portfolio_favorites : "1:N pemilik"
    users ||--o{ portfolio_favorites : "1:N target"
    users ||--o{ documentation_files : "1:N memiliki"
    achievements ||--o{ achievement_documents : "1:N bukti"
    achievements ||--o{ documentation_files : "1:N polimorfik"
    organizations ||--o{ documentation_files : "1:N polimorfik"
    trainings ||--o{ documentation_files : "1:N polimorfik"
    users ||--o{ achievements : "1:N verifikator"
    users ||--o{ organizations : "1:N verifikator"
    users ||--o{ trainings : "1:N verifikator"
    achievement_documents }o..|| file_blobs : "file_path logis"
    organizations }o..o| file_blobs : "document_file logis"
    trainings }o..o| file_blobs : "certificate_file logis"
    documentation_files }o..|| file_blobs : "file_path logis"
```

## Daftar tabel

| No. | Tabel | Fungsi |
|---:|---|---|
| 1 | `users` | Data pengguna (mahasiswa/admin), role, preferensi bahasa |
| 2 | `student_profiles` | Profil mahasiswa, NIM, slug portofolio, foto, CV |
| 3 | `profile_contacts` | Kontak/tautan portofolio milik mahasiswa |
| 4 | `achievements` | Data prestasi mahasiswa |
| 5 | `achievement_documents` | Dokumen bukti prestasi (banyak per prestasi) |
| 6 | `organizations` | Pengalaman organisasi mahasiswa |
| 7 | `trainings` | Pelatihan dan seminar mahasiswa |
| 8 | `documentation_files` | Foto dokumentasi tambahan (relasi polimorfik) |
| 9 | `notifications` | Notifikasi hasil verifikasi |
| 10 | `password_reset_tokens` | Token sekali pakai untuk lupa password |
| 11 | `activity_logs` | Audit trail aktivitas pengguna/admin |
| 12 | `admin_favorites` | Mahasiswa favorit milik admin |
| 13 | `portfolio_favorites` | Portofolio pengguna lain yang difavoritkan |
| 14 | `file_blobs` | Isi berkas unggahan (BLOB) |

## Detail relasi

| Relasi | Kardinalitas | Keterangan |
|---|---|---|
| `users` → `student_profiles` | 1 : 0..1 | `student_profiles.user_id` UNIQUE, FK ke `users.id`. Hanya mahasiswa yang memiliki profil; admin tidak. |
| `users` → `profile_contacts` | 1 : N | Kontak portofolio dimiliki satu pengguna |
| `users` → `achievements` | 1 : N | `achievements.user_id` sebagai pemilik |
| `users` → `organizations` | 1 : N | `organizations.user_id` sebagai pemilik |
| `users` → `trainings` | 1 : N | `trainings.user_id` sebagai pemilik |
| `users` → `notifications` | 1 : N | Penerima notifikasi |
| `users` → `password_reset_tokens` | 1 : N | Token reset password (CASCADE) |
| `users` → `activity_logs` | 1 : N | Pelaku aksi (SET NULL jika user dihapus) |
| `users` → `admin_favorites` | 1 : N (×2) | `admin_id` dan `student_id` |
| `users` → `portfolio_favorites` | 1 : N (×2) | `user_id` dan `target_user_id` |
| `users` → `documentation_files` | 1 : N | Pemilik berkas dokumentasi |
| `achievements` → `achievement_documents` | 1 : N | ON DELETE CASCADE, banyak dokumen per prestasi |
| `users` → `achievements/organizations/trainings` (via `verified_by`) | 1 : N | Admin yang memverifikasi/menolak |
| `achievements`, `organizations`, `trainings` → `documentation_files` | 1 : N (polimorfik) | Pasangan `kind` + `record_id` |
| `achievement_documents` → `file_blobs` | logis | `file_path` menunjuk `file_blobs.file_path` |
| `organizations` → `file_blobs` | logis | `document_file` menunjuk `file_blobs.file_path` |
| `trainings` → `file_blobs` | logis | `certificate_file` menunjuk `file_blobs.file_path` |
| `documentation_files` → `file_blobs` | logis | `file_path` menunjuk `file_blobs.file_path` |

## Constraint penting

- `student_profiles.user_id`, `student_profiles.nim`, dan `student_profiles.slug` bersifat UNIQUE.
- `achievement_documents.achievement_id` menggunakan `ON DELETE CASCADE`.
- `admin_favorites` memiliki `UNIQUE(admin_id, student_id)`.
- `portfolio_favorites` memiliki `UNIQUE(user_id, target_user_id)`.
- `file_blobs.file_path` bersifat UNIQUE.
- `password_reset_tokens.token_hash` bersifat UNIQUE.
- `verification_status` pada `achievements`, `organizations`, dan `trainings` dibatasi `pending | verified | rejected`.
- `documentation_files.kind` dibatasi `achievement | organization | training`.
- `users.role` dibatasi `student | admin`; `users.language` dibatasi `id | en`.
