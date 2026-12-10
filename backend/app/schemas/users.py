"""User, administrator, resident and employee schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.enums import ResidentRelation, UserStatus
from app.core.validation import validate_cpf, validate_password_strength
from app.schemas.auth import ResidentUnitSummary
from app.schemas.common import Email, ORMModel


class UserOut(ORMModel):
    id: str
    name: str
    email: Email
    role: str
    status: str
    created_at: datetime
    last_login_at: datetime | None = None


class AdminOut(UserOut):
    pass


class AdminCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: Email
    password: str = Field(min_length=10, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return validate_password_strength(value)


class AdminUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    email: Email | None = None
    status: UserStatus | None = None


class AdminPasswordReset(BaseModel):
    new_password: str = Field(min_length=10, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return validate_password_strength(value)


# ---------------------------------------------------------------------------
# Residents
# ---------------------------------------------------------------------------


class ResidentUnitInput(BaseModel):
    unit_id: str
    relation: ResidentRelation = ResidentRelation.OWNER


class ResidentOut(ORMModel):
    id: str
    user_id: str
    name: str
    email: Email
    cpf: str | None = None
    phone: str | None = None
    status: str
    units: list[ResidentUnitSummary] = Field(default_factory=list)
    created_at: datetime


class ResidentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: Email
    password: str = Field(min_length=10, max_length=128)
    password_confirmation: str = Field(min_length=10, max_length=128)
    cpf: str
    phone: str | None = Field(default=None, max_length=40)
    units: list[ResidentUnitInput] = Field(min_length=1)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("cpf")
    @classmethod
    def check_cpf(cls, value: str) -> str:
        return validate_cpf(value)

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def passwords_match(self) -> ResidentCreate:
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class ResidentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    email: Email | None = None
    cpf: str | None = None
    phone: str | None = Field(default=None, max_length=40)
    status: UserStatus | None = None

    @field_validator("cpf")
    @classmethod
    def check_cpf(cls, value: str | None) -> str | None:
        return validate_cpf(value) if value else value


class ResidentUnitOut(ORMModel):
    id: str
    unit_id: str
    unit_number: str
    block_name: str
    relation: str
    is_primary: bool
    moved_in_at: datetime
    moved_out_at: datetime | None = None


# ---------------------------------------------------------------------------
# Employees
# ---------------------------------------------------------------------------


class EmployeeOut(ORMModel):
    id: str
    user_id: str | None = None
    name: str
    email: Email | None = None
    position: str | None = None
    phone: str | None = None
    status: str
    created_at: datetime


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    position: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    # Optional PORTER login. When an email is given, a password is required.
    email: Email | None = None
    password: str | None = Field(default=None, min_length=10, max_length=128)

    @model_validator(mode="after")
    def requires_password_with_email(self) -> EmployeeCreate:
        if self.email and not self.password:
            raise ValueError("Informe uma senha para habilitar o acesso do funcionário.")
        if self.password and not self.email:
            raise ValueError("Informe um e-mail para habilitar o acesso do funcionário.")
        if self.password:
            validate_password_strength(self.password)
        return self


class EmployeeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    position: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    status: UserStatus | None = None
