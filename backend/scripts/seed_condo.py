"""Populate a realistic condominium dataset for manual testing.

The script is additive and idempotent: it tops the database up to the requested
number of units and residents, then enriches the system with vehicles,
reservations, packages, visitors, maintenance requests and notices exactly once
(guarded by an ``app_meta`` marker).

Typical use, from the ``backend`` directory:

    .venv/Scripts/python scripts/seed_condo.py --units 150 --residents 300

All generated residents share the configured ``DEMO_PASSWORD`` (or a documented
fallback), so any of them can be used to sign in while testing.
"""

from __future__ import annotations

import argparse
import math
import random
import re
import sys
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func, select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.core.validation import today_in_sao_paulo  # noqa: E402
from app.db.models import (  # noqa: E402
    AppMeta,
    Block,
    Employee,
    MaintenanceRequest,
    Notice,
    Notification,
    PackageDelivery,
    Reservation,
    ResidentProfile,
    Space,
    Unit,
    UnitResident,
    User,
    Vehicle,
    VisitorAccess,
)
from app.db.session import SessionLocal  # noqa: E402

UNITS_PER_BLOCK = 30
UNITS_PER_FLOOR = 3
FLOORS = range(1, 11)
RESIDENTS_PER_UNIT = 2
OPERATIONS_MARKER = "seed_condo_operations_v1"
FALLBACK_PASSWORD = "Hestia@2026"

FIRST_NAMES = [
    "Ana", "Beatriz", "Carlos", "Eduardo", "Mariana", "Rafael", "Juliana", "Bruno",
    "Camila", "Diego", "Fernanda", "Gustavo", "Helena", "Igor", "Isabela", "João",
    "Larissa", "Lucas", "Manuela", "Nicolas", "Olívia", "Pedro", "Renata", "Rodrigo",
    "Sofia", "Thiago", "Valentina", "Vitor", "Amanda", "André", "Bianca", "Caio",
    "Clara", "Daniel", "Elisa", "Felipe", "Gabriela", "Henrique", "Júlia", "Leandro",
    "Letícia", "Marcelo", "Natália", "Otávio", "Patrícia", "Rafaela", "Samuel", "Tatiane",
    "Vanessa", "Wesley",
]

LAST_NAMES = [
    "Silva", "Souza", "Lima", "Alves", "Pereira", "Costa", "Oliveira", "Santos",
    "Rodrigues", "Martins", "Ferreira", "Barbosa", "Ribeiro", "Carvalho", "Gomes",
    "Araújo", "Moreira", "Nascimento", "Cardoso", "Teixeira", "Rocha", "Correia",
    "Mendes", "Freitas", "Pinto", "Batista", "Cavalcanti", "Monteiro", "Dias", "Campos",
    "Castro", "Azevedo", "Lopes", "Farias", "Moraes", "Rezende", "Brito", "Siqueira",
    "Tavares", "Vieira", "Fonseca", "Machado", "Peixoto", "Queiroz", "Sampaio",
    "Vasconcelos", "Nogueira", "Braga", "Maia", "Coelho",
]

VEHICLE_MAKES = [
    ("Volkswagen", "Gol"), ("Volkswagen", "T-Cross"), ("Fiat", "Argo"), ("Fiat", "Pulse"),
    ("Chevrolet", "Onix"), ("Chevrolet", "Tracker"), ("Hyundai", "HB20"), ("Hyundai", "Creta"),
    ("Toyota", "Corolla"), ("Toyota", "Yaris"), ("Honda", "Civic"), ("Honda", "HR-V"),
    ("Renault", "Kwid"), ("Renault", "Duster"), ("Jeep", "Renegade"), ("Nissan", "Kicks"),
    ("Ford", "Ka"), ("Citroën", "C3"),
]
VEHICLE_COLORS = ["Prata", "Preto", "Branco", "Cinza", "Vermelho", "Azul", "Marrom"]

PACKAGE_DESCRIPTIONS = [
    "Caixa grande — Loggi", "Envelope — Mercado Livre", "Caixa média — Amazon",
    "Saco plástico — Farmácia", "Caixa pequena — Shopee", "Envelope — Correios",
    "Caixa grande — Magalu", "Caixa média — Netshoes",
]
MAINTENANCE_TITLES = [
    ("Lâmpada queimada", "A lâmpada do corredor não acende há dois dias."),
    ("Vazamento no banheiro", "Há um vazamento embaixo da pia, formando poça."),
    ("Porta do elevador", "A porta demora a fechar e faz ruído."),
    ("Interfone sem som", "O interfone toca, mas não sai áudio."),
    ("Infiltração no teto", "Mancha de umidade está crescendo no teto da sala."),
    ("Torneira pingando", "A torneira da cozinha não fecha completamente."),
    ("Grade da garagem", "O portão automático trava ao abrir."),
    ("Pintura da fachada", "Parte da pintura está descascando na área comum."),
]
COMMON_LOCATIONS = [
    "Hall de entrada", "Garagem subsolo", "Área de lazer", "Corredor do térreo",
    "Escada de emergência", "Portaria", "Jardim externo",
]
VISITOR_NAMES = [
    "Entregador Loggi", "Técnico da internet", "Visita de Ana", "Prestador de serviço",
    "Familiar do 302", "Diarista", "Corretor de imóveis", "Amigo do 104",
    "Manutenção do elevador", "Visitante do 1201",
]
NOTICE_TITLES = [
    ("Manutenção preventiva dos elevadores", "Os elevadores ficarão parados das 9h às 12h na próxima terça-feira."),
    ("Assembleia geral ordinária", "A assembleia acontece no salão de festas às 19h. Participe."),
    ("Coleta seletiva", "A coleta seletiva passa às terças e quintas, a partir das 7h."),
    ("Uso do salão de festas", "Reservas devem terminar até 22h, respeitando o silêncio."),
    ("Pintura da fachada", "A pintura da fachada começa na segunda-feira, com andaimes na área externa."),
    ("Limpeza da caixa d'água", "A caixa d'água será limpa no sábado, das 8h às 11h."),
    ("Mudança de horário da portaria", "A partir do dia 1º, a portaria funciona 24h com dois turnos."),
    ("Segurança na garagem", "Mantenha as portas dos veículos travadas e não deixe objetos à vista."),
    ("Festa junina do condomínio", "A festa junina será no dia 24, a partir das 16h, na área de lazer."),
    ("Revisão das áreas comuns", "A administração fará uma vistoria nas áreas comuns na próxima semana."),
    ("Aviso de dedetização", "A dedetização ocorre na quinta-feira, das 14h às 17h."),
    ("Cadastro de veículos", "Atualize o cadastro de veículos na portaria até o fim do mês."),
]
NOTICE_CATEGORIES = ["Informativo", "Manutenção", "Segurança", "Eventos", "Administração"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _slug(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", ".", normalized.lower()).strip(".")


def _cpf_from_base(base_nine: int) -> str:
    digits = f"{base_nine:09d}"
    if len(digits) != 9 or len(set(digits)) == 1:
        raise ValueError("Base de CPF inválida")
    for length in (9, 10):
        total = sum(
            int(digit) * weight
            for digit, weight in zip(digits[:length], range(length + 1, 1, -1))
        )
        check = (total * 10) % 11
        digits += str(0 if check == 10 else check)
    return digits


def _plate(rng: random.Random, used: set[str]) -> str:
    letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    while True:
        plate = (
            rng.choice(letters)
            + rng.choice(letters)
            + rng.choice(letters)
            + str(rng.randint(0, 9))
            + rng.choice(letters)
            + f"{rng.randint(0, 99):02d}"
        )
        if plate not in used:
            used.add(plate)
            return plate


def _password() -> str:
    if settings.demo_password is not None:
        value = settings.demo_password.get_secret_value()
        if value:
            return value
    return FALLBACK_PASSWORD


def _ensure_structure(db: Session, target_units: int) -> list[Unit]:
    needed_blocks = math.ceil(target_units / UNITS_PER_BLOCK)
    existing_blocks = {block.name: block for block in db.scalars(select(Block))}

    for index in range(needed_blocks):
        name = f"Bloco {chr(ord('A') + index)}"
        if name not in existing_blocks:
            block = Block(
                name=name,
                address=f"Rua das Acácias, {120 + index * 20}",
                description=f"Torre {name.split()[-1]}",
                status="ACTIVE",
            )
            db.add(block)
            existing_blocks[name] = block
    db.flush()

    numbers = [
        f"{floor}{unit:02d}"
        for floor in FLOORS
        for unit in range(1, UNITS_PER_FLOOR + 1)
    ]
    existing_units = {
        (unit.block_id, unit.number): unit for unit in db.scalars(select(Unit))
    }
    created = 0
    total = len(existing_units)
    for index in range(needed_blocks):
        if total >= target_units:
            break
        name = f"Bloco {chr(ord('A') + index)}"
        block = existing_blocks[name]
        for number in numbers:
            if total >= target_units:
                break
            key = (block.id, number)
            if key not in existing_units:
                unit = Unit(block_id=block.id, number=number, status="ACTIVE")
                db.add(unit)
                existing_units[key] = unit
                created += 1
                total += 1
    db.commit()
    print(f"  structure: +{created} units, {total} total")

    return list(
        db.scalars(
            select(Unit).join(Block).order_by(Block.name.asc(), Unit.number.asc())
        )
    )


COMMON_SPACES = [
    ("Salão de festas", "Salão para eventos com cozinha de apoio.", 80, "Térreo — Bloco A"),
    ("Churrasqueira", "Churrasqueira coletiva com mesas e bancos.", 30, "Área de lazer"),
    ("Quadra de tênis", "Quadra de saibro iluminada.", 4, "Área de lazer"),
    ("Piscina", "Piscina adulto e infantil com raia de 20 m.", 40, "Área de lazer"),
    ("Academia", "Academia equipada para musculação e cardio.", 25, "Térreo — Bloco B"),
    ("Salão gourmet", "Espaço gourmet com forno e churrasqueira.", 20, "Cobertura — Bloco C"),
    ("Brinquedoteca", "Espaço coberto para crianças de 2 a 10 anos.", 18, "Térreo — Bloco D"),
    ("Espaço pet", "Área cercada para cães de pequeno e médio porte.", 10, "Jardim externo"),
    ("Quadra poliesportiva", "Quadra para futebol, vôlei e basquete.", 22, "Área de lazer"),
    ("Cinema", "Sala de cinema com 24 poltronas.", 24, "Térreo — Bloco E"),
]


def _ensure_spaces(db: Session) -> None:
    existing = set(db.scalars(select(Space.name)))
    created = 0
    for name, description, capacity, location in COMMON_SPACES:
        if name not in existing:
            db.add(
                Space(
                    name=name,
                    description=description,
                    capacity=capacity,
                    location=location,
                    status="ACTIVE",
                )
            )
            created += 1
    db.commit()
    print(f"  spaces: +{created}, {len(existing) + created} total")


def _active_links(db: Session) -> list[UnitResident]:
    return list(
        db.scalars(
            select(UnitResident).where(UnitResident.moved_out_at.is_(None))
        )
    )


def _ensure_residents(db: Session, units: list[Unit], target: int, seed: int) -> None:
    rng = random.Random(seed)
    existing_users = int(
        db.scalar(select(func.count()).select_from(User).where(User.role == "RESIDENT")) or 0
    )
    to_create = max(0, target - existing_users)
    if to_create == 0:
        print(f"  residents: already at {existing_users}, nothing to add")
        return

    links = _active_links(db)
    links_by_unit: dict[str, int] = {}
    primary_units: set[str] = set()
    for link in links:
        links_by_unit[link.unit_id] = links_by_unit.get(link.unit_id, 0) + 1
        if link.is_primary:
            primary_units.add(link.unit_id)

    slots: list[str] = []
    for unit in units:
        free = RESIDENTS_PER_UNIT - links_by_unit.get(unit.id, 0)
        slots.extend([unit.id] * max(0, free))
    # Extremely defensive: if there are more residents than free slots, allow a
    # third resident in some units instead of silently creating fewer people.
    cursor = 0
    while len(slots) < to_create and units:
        slots.append(units[cursor % len(units)].id)
        cursor += 1
    slots = slots[:to_create]

    used_emails = {
        email.lower() for email in db.scalars(select(User.email))
    }
    used_cpfs = {
        cpf for cpf in db.scalars(select(ResidentProfile.cpf)) if cpf
    }

    password_hash = hash_password(_password())
    moved_in_base = _now() - timedelta(days=900)

    created = 0
    email_suffix = 1
    cpf_base = 100_000_000
    for slot_index, unit_id in enumerate(slots):
        first = rng.choice(FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        name = f"{first} {last}"

        email_local = _slug(name)
        email = f"{email_local}@hestia.local"
        while email in used_emails:
            email_suffix += 1
            email = f"{email_local}.{email_suffix}@hestia.local"
        used_emails.add(email)

        while True:
            cpf = _cpf_from_base(cpf_base)
            cpf_base += 1
            if cpf not in used_cpfs:
                break
        used_cpfs.add(cpf)

        user = User(
            name=name,
            email=email,
            password_hash=password_hash,
            role="RESIDENT",
            status="ACTIVE",
        )
        db.add(user)
        db.flush()

        phone = f"(21) 9{rng.randint(1000, 9999):04d}-{rng.randint(1000, 9999):04d}"
        profile = ResidentProfile(user_id=user.id, cpf=cpf, phone=phone)
        db.add(profile)
        db.flush()

        is_primary = unit_id not in primary_units
        if is_primary:
            primary_units.add(unit_id)
            relation = "OWNER"
        else:
            relation = rng.choices(["TENANT", "DEPENDENT"], weights=[7, 3], k=1)[0]

        db.add(
            UnitResident(
                unit_id=unit_id,
                resident_id=profile.id,
                relation=relation,
                is_primary=is_primary,
                moved_in_at=moved_in_base + timedelta(days=rng.randint(0, 700)),
            )
        )
        created += 1

        if created % 25 == 0:
            db.commit()
            print(f"  residents: {created}/{to_create}")

    db.commit()
    print(f"  residents: +{created}, {existing_users + created} total")


def _roster(db: Session) -> tuple[dict[str, list[str]], dict[str, str]]:
    """Return unit -> resident user ids and resident user id -> name."""
    unit_users: dict[str, list[str]] = {}
    names: dict[str, str] = {}
    rows = db.execute(
        select(UnitResident.unit_id, User.id, User.name)
        .join(ResidentProfile, ResidentProfile.id == UnitResident.resident_id)
        .join(User, User.id == ResidentProfile.user_id)
        .where(UnitResident.moved_out_at.is_(None))
        .order_by(UnitResident.is_primary.desc())
    )
    for unit_id, user_id, name in rows:
        unit_users.setdefault(unit_id, []).append(user_id)
        names[user_id] = name
    return unit_users, names


def _seed_operations(db: Session, seed: int) -> None:
    if db.get(AppMeta, OPERATIONS_MARKER) is not None:
        print("  operations: marker found, skipping")
        return

    rng = random.Random(seed + 1)
    unit_users, names = _roster(db)
    units_with_people = sorted(unit_users)
    if not units_with_people:
        print("  operations: no residents, skipping")
        return

    staff = list(
        db.scalars(select(User).where(User.role.in_(("SUPER_ADMIN", "ADMIN", "PORTER"))))
    )
    admin = next(
        (user for user in staff if user.role in ("SUPER_ADMIN", "ADMIN")),
        staff[0] if staff else None,
    )
    porter = next((user for user in staff if user.role == "PORTER"), admin)
    if admin is None:
        print("  operations: no staff account, skipping")
        return

    now = _now()
    used_plates: set[str] = set(db.scalars(select(Vehicle.plate)))

    # Scale the operational history with the size of the condominium instead of
    # using fixed demo totals. 250 units ~= 337 vehicles, 225 reservations, etc.
    household_count = len(units_with_people)
    vehicle_target = max(60, round(household_count * 1.35))
    reservation_target = max(45, round(household_count * 0.9))
    package_target = max(60, round(household_count * 0.7))
    visitor_target = max(70, round(household_count * 1.0))
    maintenance_target = max(35, round(household_count * 0.35))

    # --- Vehicles ---------------------------------------------------------
    vehicles = 0
    for _ in range(vehicle_target):
        unit_id = rng.choice(units_with_people)
        make, model = rng.choice(VEHICLE_MAKES)
        db.add(
            Vehicle(
                plate=_plate(rng, used_plates),
                brand=make,
                model=model,
                color=rng.choice(VEHICLE_COLORS),
                unit_id=unit_id,
            )
        )
        vehicles += 1

    # --- Reservations -----------------------------------------------------
    spaces = list(db.scalars(select(Space).where(Space.status == "ACTIVE")))
    today = today_in_sao_paulo()
    occupied: dict[tuple[str, date], list[tuple[int, int]]] = {}
    for reservation in db.scalars(select(Reservation).where(Reservation.status != "CANCELLED")):
        occupied.setdefault((reservation.space_id, reservation.date), []).append(
            (reservation.start_minute, reservation.end_minute)
        )

    reservations = 0
    attempts = 0
    while reservations < reservation_target and spaces and attempts < reservation_target * 20:
        attempts += 1
        space = rng.choice(spaces)
        day = today + timedelta(days=rng.randint(-10, 30))
        start = rng.choice([8, 10, 12, 14, 16, 18, 20]) * 60
        end = start + 120
        window = occupied.setdefault((space.id, day), [])
        if any(start < other_end and end > other_start for other_start, other_end in window):
            continue
        window.append((start, end))
        unit_id = rng.choice(units_with_people)
        resident_id = rng.choice(unit_users[unit_id])
        status = rng.choices(
            ["CONFIRMED", "PENDING", "CANCELLED"], weights=[6, 3, 1], k=1
        )[0]
        db.add(
            Reservation(
                space_id=space.id,
                unit_id=unit_id,
                resident_user_id=resident_id,
                date=day,
                start_minute=start,
                end_minute=end,
                status=status,
                notes=rng.choice([None, "Reserva de teste", "Uso familiar", "Evento do morador"]),
                created_by_id=resident_id if status == "PENDING" else admin.id,
            )
        )
        reservations += 1

    # --- Packages ---------------------------------------------------------
    packages = 0
    for index in range(package_target):
        unit_id = rng.choice(units_with_people)
        resident_id = rng.choice(unit_users[unit_id])
        received = now - timedelta(days=rng.randint(0, 25), hours=rng.randint(0, 20))
        picked_up = index % 3 != 0
        db.add(
            PackageDelivery(
                description=rng.choice(PACKAGE_DESCRIPTIONS),
                unit_id=unit_id,
                recipient=names[resident_id],
                received_at=received,
                picked_up_at=received + timedelta(hours=rng.randint(2, 48)) if picked_up else None,
                status="PICKED_UP" if picked_up else "WAITING",
                created_by_id=porter.id,
                created_at=received,
            )
        )
        packages += 1

    # --- Visitors ---------------------------------------------------------
    visitors = 0
    for _ in range(visitor_target):
        unit_id = rng.choice(units_with_people + [None])
        entry = now - timedelta(days=rng.randint(0, 20), hours=rng.randint(0, 15))
        closed = rng.random() < 0.6
        db.add(
            VisitorAccess(
                name=rng.choice(VISITOR_NAMES),
                kind=rng.choices(["VISITOR", "SERVICE_PROVIDER"], weights=[7, 3], k=1)[0],
                unit_id=unit_id,
                entry_at=entry,
                exit_at=entry + timedelta(hours=rng.randint(1, 6)) if closed else None,
                status="CLOSED" if closed else "IN_PROGRESS",
                created_by_id=porter.id,
                created_at=entry,
            )
        )
        visitors += 1

    # --- Maintenance ------------------------------------------------------
    maintenance = 0
    for _ in range(maintenance_target):
        title, description = rng.choice(MAINTENANCE_TITLES)
        has_unit = rng.random() < 0.7
        unit_id = rng.choice(units_with_people) if has_unit else None
        opened = now - timedelta(days=rng.randint(0, 40))
        status = rng.choices(["OPEN", "IN_PROGRESS", "DONE"], weights=[4, 3, 3], k=1)[0]
        db.add(
            MaintenanceRequest(
                title=title,
                description=description,
                unit_id=unit_id,
                location=None if unit_id else rng.choice(COMMON_LOCATIONS),
                status=status,
                opened_at=opened,
                closed_at=opened + timedelta(days=rng.randint(1, 10)) if status == "DONE" else None,
                created_by_id=porter.id,
                updated_at=opened,
            )
        )
        maintenance += 1

    # --- Notices + broadcast notifications --------------------------------
    notices = 0
    for index, (title, body) in enumerate(NOTICE_TITLES):
        published = index < 9
        published_at = now - timedelta(days=rng.randint(0, 30)) if published else None
        notice = Notice(
            title=title,
            body=body,
            category=rng.choice(NOTICE_CATEGORIES),
            status="PUBLISHED" if published else "DRAFT",
            published_at=published_at,
            author_id=admin.id,
        )
        db.add(notice)
        db.flush()
        if published:
            db.add(
                Notification(
                    title=title,
                    body=body,
                    audience="ALL",
                    created_by_id=admin.id,
                    created_at=published_at or now,
                )
            )
        notices += 1

    # --- Employees --------------------------------------------------------
    employee_specs = [
        ("Marcos Vieira", "Zelador", "(21) 98888-2001"),
        ("Fernanda Rocha", "Auxiliar de limpeza", "(21) 98888-2002"),
        ("Paulo Andrade", "Jardineiro", "(21) 98888-2003"),
        ("Sérgio Matos", "Eletricista", "(21) 98888-2004"),
        ("Luciana Freitas", "Segurança", "(21) 98888-2005"),
        ("Roberto Nunes", "Porteiro — turno diurno", "(21) 98888-2006"),
        ("Cláudia Barros", "Porteira — turno noturno", "(21) 98888-2007"),
        ("Anderson Pires", "Auxiliar de manutenção", "(21) 98888-2008"),
        ("Débora Lemos", "Auxiliar de limpeza", "(21) 98888-2009"),
        ("Ricardo Salles", "Encarregado de portaria", "(21) 98888-2010"),
        ("Patrícia Duarte", "Auxiliar administrativo", "(21) 98888-2011"),
        ("Jonas Ribeiro", "Vigia noturno", "(21) 98888-2012"),
    ]
    for name, position, phone in employee_specs:
        db.add(Employee(name=name, position=position, phone=phone, status="ACTIVE"))

    db.add(
        AppMeta(
            key=OPERATIONS_MARKER,
            value=_now().isoformat(),
        )
    )
    db.commit()
    print(
        "  operations: "
        f"+{vehicles} vehicles, +{reservations} reservations, +{packages} packages, "
        f"+{visitors} visitors, +{maintenance} maintenance, +{notices} notices, "
        f"+{len(employee_specs)} employees"
    )


def _summary(db: Session) -> None:
    counts = {
        "blocks": Block,
        "units": Unit,
        "residents": ResidentProfile,
        "vehicles": Vehicle,
        "reservations": Reservation,
        "packages": PackageDelivery,
        "visitors": VisitorAccess,
        "maintenance": MaintenanceRequest,
        "notices": Notice,
        "notifications": Notification,
        "employees": Employee,
    }
    print("\nFinal totals:")
    for label, model in counts.items():
        total = int(db.scalar(select(func.count()).select_from(model)) or 0)
        print(f"  {label:14} {total}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed a realistic condominium dataset.")
    parser.add_argument("--units", type=int, default=150, help="target number of units")
    parser.add_argument("--residents", type=int, default=300, help="target number of residents")
    parser.add_argument("--seed", type=int, default=20261206, help="random seed")
    parser.add_argument(
        "--skip-operations",
        action="store_true",
        help="only create structure and residents",
    )
    args = parser.parse_args()

    if args.units < 1 or args.residents < 0:
        parser.error("--units must be >= 1 and --residents >= 0")

    print(f"Seeding condo: {args.units} units, {args.residents} residents")
    with SessionLocal() as db:
        units = _ensure_structure(db, args.units)
        _ensure_spaces(db)
        _ensure_residents(db, units, args.residents, args.seed)
        if not args.skip_operations:
            _seed_operations(db, args.seed)
        _summary(db)


if __name__ == "__main__":
    main()
