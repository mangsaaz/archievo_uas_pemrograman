"""Pembuatan skema tabel Turso sesuai PRD bagian 10."""
from __future__ import annotations

from .db import batch, execute
from .db import TursoError

STATEMENTS: list[str] = [
    """
    create table if not exists users (
      id integer primary key autoincrement,
      name text not null,
      email text not null unique,
      password text not null,
      role text not null default 'student' check (role in ('student','admin')),
      language text not null default 'id' check (language in ('id','en')),
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists student_profiles (
      id integer primary key autoincrement,
      user_id integer not null unique references users(id) on delete cascade,
      nim text not null unique,
      full_name text not null,
      slug text not null unique,
      phone text,
      study_program text,
      faculty text,
      generation integer,
      photo text,
      bio text,
      motto text,
      address text,
      linkedin_url text,
      github_url text,
      website_url text,
      instagram_url text,
      skills text,
      languages text,
      cv_file text,
      is_public integer not null default 1,
      show_contact integer not null default 0,
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists profile_contacts (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      platform text not null,
      label text,
      value text not null,
      sort_order integer not null default 0,
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists achievements (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      title text not null,
      description text,
      category text,
      competition_level text,
      organizer text,
      achievement_date text,
      year integer,
      rank text,
      location text,
      verification_status text not null default 'pending'
        check (verification_status in ('pending','verified','rejected')),
      rejection_reason text,
      verified_by integer references users(id),
      verified_at text,
      submitted_at text not null default (datetime('now')),
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists achievement_documents (
      id integer primary key autoincrement,
      achievement_id integer not null references achievements(id) on delete cascade,
      file_name text not null,
      file_path text not null,
      file_type text not null,
      file_size integer not null default 0,
      document_type text not null default 'certificate',
      created_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists organizations (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      organization_name text not null,
      position text,
      start_date text,
      end_date text,
      description text,
      document_file text,
      verification_status text not null default 'pending'
        check (verification_status in ('pending','verified','rejected')),
      rejection_reason text,
      verified_by integer references users(id),
      verified_at text,
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists trainings (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      title text not null,
      type text,
      organizer text,
      event_date text,
      duration text,
      description text,
      certificate_file text,
      verification_status text not null default 'pending'
        check (verification_status in ('pending','verified','rejected')),
      rejection_reason text,
      verified_by integer references users(id),
      verified_at text,
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists notifications (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      title text not null,
      message text not null,
      type text not null default 'verification',
      is_read integer not null default 0,
      created_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists activity_logs (
      id integer primary key autoincrement,
      user_id integer references users(id) on delete set null,
      action text not null,
      description text,
      table_name text,
      record_id integer,
      created_at text not null default (datetime('now'))
    )
    """,
    """
    create table if not exists admin_favorites (
      id integer primary key autoincrement,
      admin_id integer not null references users(id) on delete cascade,
      student_id integer not null references users(id) on delete cascade,
      created_at text not null default (datetime('now')),
      unique(admin_id, student_id)
    )
    """,
    """
    create table if not exists portfolio_favorites (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      target_user_id integer not null references users(id) on delete cascade,
      created_at text not null default (datetime('now')),
      unique(user_id, target_user_id)
    )
    """,
    "create index if not exists idx_portfolio_favorites_user on portfolio_favorites(user_id)",
    "create index if not exists idx_portfolio_favorites_target on portfolio_favorites(target_user_id)",
    "create index if not exists idx_achievements_user on achievements(user_id)",
    "create index if not exists idx_achievements_status on achievements(verification_status)",
    "create index if not exists idx_organizations_user on organizations(user_id)",
    "create index if not exists idx_trainings_user on trainings(user_id)",
    "create index if not exists idx_notifications_user on notifications(user_id, is_read)",
    "create index if not exists idx_profile_contacts_user on profile_contacts(user_id)",
    "create index if not exists idx_documents_achievement on achievement_documents(achievement_id)",
    """
    create table if not exists password_reset_tokens (
      id integer primary key autoincrement,
      user_id integer not null references users(id) on delete cascade,
      token_hash text not null unique,
      expires_at text not null,
      used_at text,
      created_at text not null default (datetime('now'))
    )
    """,
    "create index if not exists idx_password_reset_tokens_user on password_reset_tokens(user_id)",
    "create index if not exists idx_password_reset_tokens_hash on password_reset_tokens(token_hash)",
    """
    create table if not exists documentation_files (
      id integer primary key autoincrement,
      kind text not null check (kind in ('achievement','organization','training')),
      record_id integer not null,
      user_id integer not null references users(id) on delete cascade,
      file_name text not null,
      file_path text not null,
      file_type text not null,
      file_size integer not null default 0,
      created_at text not null default (datetime('now'))
    )
    """,
    "create index if not exists idx_documentation_files_record on documentation_files(kind, record_id)",
    "create index if not exists idx_documentation_files_path on documentation_files(file_path)",
    """
    create table if not exists file_blobs (
      id integer primary key autoincrement,
      file_path text not null unique,
      file_name text not null,
      file_type text not null,
      file_size integer not null default 0,
      data blob not null,
      created_at text not null default (datetime('now'))
    )
    """, 
    "create index if not exists idx_file_blobs_path on file_blobs(file_path)",
    "create index if not exists idx_admin_favorites_admin on admin_favorites(admin_id)",
]


def create_schema() -> None:
    batch([(sql, ()) for sql in STATEMENTS])
    # Migrasi kolom yang ditambahkan setelah instalasi awal. Aman dijalankan berulang kali.
    try:
        execute("alter table users add column language text not null default 'id'", ())
    except TursoError:
        pass
    # Migrasi audit trail. Aman dijalankan berulang kali.
    for column, definition in (("role", "text"), ("before_data", "text"),
                               ("after_data", "text"), ("changed_fields", "text")):
        try:
            execute(f"alter table activity_logs add column {column} {definition}")
        except TursoError:
            pass
    for column in ("role", "action", "table_name", "created_at"):
        try:
            execute(f"create index if not exists idx_activity_logs_{column} on activity_logs({column})")
        except TursoError:
            pass
