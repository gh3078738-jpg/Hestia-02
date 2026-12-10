"""Notices and notification schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.core.enums import NoticeStatus, NotificationAudience
from app.schemas.common import ORMModel


class NoticeOut(ORMModel):
    id: str
    title: str
    body: str
    category: str
    status: str
    published_at: datetime | None = None
    author_id: str
    author_name: str
    created_at: datetime


class NoticeCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=20000)
    category: str = Field(default="Informativo", max_length=80)
    status: NoticeStatus = NoticeStatus.DRAFT


class NoticeUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    body: str | None = Field(default=None, min_length=3, max_length=20000)
    category: str | None = Field(default=None, max_length=80)
    status: NoticeStatus | None = None


class NotificationOut(BaseModel):
    id: str
    title: str
    body: str
    audience: str
    recipient_id: str | None = None
    created_by_name: str
    created_at: datetime
    read_at: datetime | None = None
    dismissed_at: datetime | None = None


class NotificationCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=5000)
    audience: NotificationAudience = NotificationAudience.ALL
    recipient_id: str | None = None

    @model_validator(mode="after")
    def user_audience_requires_recipient(self) -> NotificationCreate:
        if self.audience == NotificationAudience.USER and not self.recipient_id:
            raise ValueError("Selecione o destinatário da notificação.")
        if self.audience != NotificationAudience.USER and self.recipient_id:
            raise ValueError("Destinatário só é permitido para o público 'USER'.")
        return self
