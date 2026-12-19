"""Register, login, dan sesi JWT."""
from fastapi import APIRouter, Depends, HTTPException, status

from ..db import execute, insert, query_one
from ..schemas import LanguageIn, LoginIn, RegisterIn, TokenOut, UserOut
from ..security import create_access_token, current_user, hash_password, verify_password
from ..services.helpers import log_activity, unique_slug

router = APIRouter(prefix="/api/auth", tags=["Autentikasi"])


@router.post("/register", response_model=TokenOut, status_code=201)
def register(data: RegisterIn):
    email = data.email.lower().strip()
    if query_one("select id from users where lower(email) = ?", (email,)):
        raise HTTPException(status_code=409, detail="Email sudah terdaftar.")
    if query_one("select id from student_profiles where nim = ?", (data.nim.strip(),)):
        raise HTTPException(status_code=409, detail="NIM sudah terdaftar.")

    user_id = insert(
        "insert into users (name, email, password, role) values (?, ?, ?, 'student')",
        (data.name.strip(), email, hash_password(data.password)),
    )
    slug = unique_slug(data.name)
    insert(
        """insert into student_profiles
           (user_id, nim, full_name, slug, study_program, faculty, generation)
           values (?, ?, ?, ?, ?, ?, ?)""",
        (user_id, data.nim.strip(), data.name.strip(), slug,
         data.study_program, "Fakultas Sains dan Teknologi", data.generation),
    )
    user = query_one(
        "select u.id,u.name,u.email,u.role,u.language,p.nim,p.slug from users u"
        " left join student_profiles p on p.user_id=u.id where u.id=?", (user_id,)
    )
    log_activity(user_id, "register", "Mahasiswa membuat akun.", "users", user_id)
    return {"access_token": create_access_token(user), "user": user}


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn):
    user_record = query_one(
        "select id,name,email,role,password from users where lower(email)=?",
        (data.email.lower().strip(),),
    )
    if not user_record or not verify_password(data.password, user_record["password"]):
        raise HTTPException(status_code=401, detail="Email atau password salah.",
                            headers={"WWW-Authenticate": "Bearer"})
    user = query_one(
        "select u.id,u.name,u.email,u.role,u.language,p.nim,p.slug from users u"
        " left join student_profiles p on p.user_id=u.id where u.id=?",
        (user_record["id"],),
    )
    log_activity(user["id"], "login", "Pengguna login.", "users", user["id"])
    return {"access_token": create_access_token(user), "user": user}


@router.get("/me")
def me(user=Depends(current_user)):
    return user


@router.patch("/language")
def update_language(data: LanguageIn, user=Depends(current_user)):
    execute("update users set language=?, updated_at=datetime('now') where id=?", (data.language, user["id"]))
    return {"language": data.language}


@router.post("/logout")
def logout(user=Depends(current_user)):
    # JWT stateless: hapus token di client; token kedaluwarsa sesuai ACCESS_TOKEN_MINUTES.
    log_activity(user["id"], "logout", "Pengguna logout.", "users", user["id"], user["role"])
    return {"message": "Logout berhasil. Hapus access_token di client.", "user_id": user["id"]}
