"""Reusable validation and formatting helpers."""

from __future__ import annotations

import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

from email_validator import EmailNotValidError, validate_email

SAO_PAULO = ZoneInfo("America/Sao_Paulo")
TIME_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
PLATE_PATTERN = re.compile(r"^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$")

# `.local` is reserved for mDNS (RFC 6762), so email_validator rejects it even in
# test mode. Héstia intentionally supports offline installs whose administrator
# is `someone@...local`, so those addresses get a conservative syntax check.
_LOCAL_EMAIL_PATTERN = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+"
    r"@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.local$"
)


def validate_email_address(value: str) -> str:
    """Validate and normalize an email.

    `test_environment=True` accepts RFC 2606 domains such as `.test` and
    `.example`; local `.local` addresses are handled separately below. DNS
    deliverability is never checked, only syntax.
    """
    email = value.strip()
    try:
        result = validate_email(email, check_deliverability=False, test_environment=True)
    except EmailNotValidError as exc:
        if not _LOCAL_EMAIL_PATTERN.fullmatch(email):
            raise ValueError("Informe um e-mail válido.") from exc
        return email.lower()
    return result.normalized.lower()


def validate_cpf(value: str) -> str:
    """Validate the two CPF check digits and return digits only."""
    digits = re.sub(r"\D", "", value)
    if len(digits) != 11 or len(set(digits)) == 1:
        raise ValueError("Informe um CPF válido.")
    for length in (9, 10):
        total = sum(int(digit) * weight for digit, weight in zip(digits[:length], range(length + 1, 1, -1)))
        check = (total * 10) % 11
        if check == 10:
            check = 0
        if int(digits[length]) != check:
            raise ValueError("Informe um CPF válido.")
    return digits


def validate_password_strength(value: str) -> str:
    if len(value) < 10:
        raise ValueError("A senha deve ter pelo menos 10 caracteres.")
    if len(value) > 128:
        raise ValueError("A senha deve ter no máximo 128 caracteres.")
    if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
        raise ValueError("A senha deve conter letras e números.")
    return value


def normalize_plate(value: str) -> str:
    plate = re.sub(r"[^A-Za-z0-9]", "", value).upper()
    if not PLATE_PATTERN.fullmatch(plate):
        raise ValueError("Informe uma placa válida (AAA1A23 ou AAA1234).")
    return plate


def parse_time_to_minutes(value: str) -> int:
    if not TIME_PATTERN.fullmatch(value):
        raise ValueError("Informe um horário no formato HH:MM.")
    hours, minutes = (int(part) for part in value.split(":"))
    return hours * 60 + minutes


def minutes_to_time(value: int) -> str:
    return f"{value // 60:02d}:{value % 60:02d}"


def today_in_sao_paulo() -> date:
    return datetime.now(SAO_PAULO).date()


def naive_utc_now() -> datetime:
    """SQLite stores naive datetimes; the application treats them as UTC."""
    return datetime.now(ZoneInfo("UTC")).replace(tzinfo=None)


def iso_utc(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=ZoneInfo("UTC"))
    return value.astimezone(ZoneInfo("UTC")).isoformat().replace("+00:00", "Z")
