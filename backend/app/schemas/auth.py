"""Authentication schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field, model_validator

from app.core.validation import validate_password_strength
from app.schemas.common import Email, ORMModel


class LoginInput(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class CsrfResponse(BaseModel):
    csrf_token: str


class ResidentUnitSummary(ORMModel):
    id: str
    number: str
    block_name: str
    relation: str
    is_primary: bool


class SessionUser(BaseModel):
    id: str
    name: str
    email: Email
    role: str
    status: str
    must_change_password: bool = False
    units: list[ResidentUnitSummary] = Field(default_factory=list)


class ChangePasswordInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=10, max_length=128)

    @model_validator(mode="after")
    def check_strength(self) -> ChangePasswordInput:
        validate_password_strength(self.new_password)
        if self.current_password == self.new_password:
            raise ValueError("A nova senha deve ser diferente da senha atual.")
        return self


class LoginResponse(BaseModel):
    user: SessionUser
    csrf_token: str
