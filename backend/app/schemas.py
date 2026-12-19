"""Pydantic schemas untuk request/response API."""
from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from .services.contacts import PLATFORMS


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    nim: str = Field(min_length=5, max_length=30)
    password: str = Field(min_length=8, max_length=128)
    study_program: str | None = Field(default=None, max_length=120)
    generation: int | None = Field(default=None, ge=1900, le=2100)

    @field_validator("name", "nim")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    nim: str | None = None
    slug: str | None = None
    language: str = 'id'


class LanguageIn(BaseModel):
    language: str = Field(pattern='^(id|en)$')


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    study_program: str | None = Field(default=None, max_length=120)
    faculty: str | None = Field(default=None, max_length=120)
    generation: int | None = Field(default=None, ge=1900, le=2100)
    bio: str | None = Field(default=None, max_length=1000)
    motto: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=500)
    linkedin_url: str | None = None
    github_url: str | None = None
    website_url: str | None = None
    instagram_url: str | None = None
    skills: list[str] | None = None
    languages: list[str] | None = None
    is_public: bool | None = None

    @field_validator("linkedin_url", "github_url", "website_url", "instagram_url")
    @classmethod
    def valid_url(cls, value: str | None) -> str | None:
        if value is not None and value and not value.startswith(("https://", "http://")):
            raise ValueError("URL harus dimulai dengan http:// atau https://")
        return value


class ContactIn(BaseModel):
    platform: str
    label: str | None = Field(default=None, max_length=60)
    value: str = Field(min_length=1, max_length=300)

    @field_validator("platform")
    @classmethod
    def valid_platform(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in PLATFORMS:
            raise ValueError("Platform kontak tidak didukung.")
        return value

    @field_validator("value")
    @classmethod
    def strip_value(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Isi kontak tidak boleh kosong.")
        return value

    @field_validator("label")
    @classmethod
    def strip_label(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return value.strip() or None


class ContactUpdate(BaseModel):
    platform: str | None = None
    label: str | None = Field(default=None, max_length=60)
    value: str | None = Field(default=None, min_length=1, max_length=300)

    @field_validator("platform")
    @classmethod
    def valid_platform(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip().lower()
        if value not in PLATFORMS:
            raise ValueError("Platform kontak tidak didukung.")
        return value

    @field_validator("value")
    @classmethod
    def strip_value(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Isi kontak tidak boleh kosong.")
        return value

    @field_validator("label")
    @classmethod
    def strip_label(cls, value: str | None) -> str | None:
        if value is None:
            return value
        return value.strip() or None


class AchievementIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    category: str | None = Field(default=None, max_length=80)
    competition_level: str | None = Field(default=None, max_length=80)
    organizer: str | None = Field(default=None, max_length=200)
    achievement_date: date | None = None
    year: int | None = Field(default=None, ge=1900, le=2100)
    rank: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def fill_year(self) -> "AchievementIn":
        if self.year is None and self.achievement_date:
            self.year = self.achievement_date.year
        return self


class AdminAchievementIn(AchievementIn):
    """Payload admin untuk CRUD laporan prestasi (mewarisi validasi AchievementIn)."""

    user_id: int | None = None
    verification_status: str | None = None

    @field_validator("verification_status")
    @classmethod
    def check_status(cls, value: str | None) -> str | None:
        if value is not None and value not in {"pending", "verified", "rejected"}:
            raise ValueError("Status verifikasi tidak valid.")
        return value


class OrganizationIn(BaseModel):
    organization_name: str = Field(min_length=2, max_length=200)
    position: str | None = Field(default=None, max_length=120)
    start_date: date | None = None
    end_date: date | None = None
    description: str | None = Field(default=None, max_length=5000)


class TrainingIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    type: str | None = Field(default=None, max_length=80)
    organizer: str | None = Field(default=None, max_length=200)
    event_date: date | None = None
    duration: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=5000)


class AdminOrganizationIn(OrganizationIn):
    user_id: int | None = None
    verification_status: str | None = None


class AdminTrainingIn(TrainingIn):
    user_id: int | None = None
    verification_status: str | None = None
    description: str | None = Field(default=None, max_length=5000)


class VerificationIn(BaseModel):
    status: str
    rejection_reason: str | None = Field(default=None, max_length=2000)

    @field_validator("status")
    @classmethod
    def check_status(cls, value: str) -> str:
        if value not in {"verified", "rejected"}:
            raise ValueError("Status harus verified atau rejected")
        return value

    @model_validator(mode="after")
    def reason_required(self) -> "VerificationIn":
        if self.status == "rejected" and not (self.rejection_reason or "").strip():
            raise ValueError("Alasan penolakan wajib diisi")
        return self


class NotificationReadIn(BaseModel):
    is_read: bool = True


class PageOut(BaseModel):
    items: list[dict[str, Any]]
    meta: dict[str, Any]


class ConfiguredModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)
