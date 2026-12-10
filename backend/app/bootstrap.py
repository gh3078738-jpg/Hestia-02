"""First-run bootstrap and optional demo data.

Rules that keep installations safe:
- The first SUPER_ADMIN (síndico) is created only when the users table is empty.
- Passwords always come from the environment; there is no built-in default.
- Demo data is inserted only once, only into an empty business database, and
  never overwrites real records.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.core.validation import today_in_sao_paulo
from app.db.models import (
    AppMeta,
    Block,
    Employee,
    MaintenanceRequest,
    Notice,
    Notification,
    NotificationRead,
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
from app.db.session import SessionLocal

logger = logging.getLogger("hestia.bootstrap")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _cpf(base_nine: str) -> str:
    """Build a valid CPF from nine digits for the demo dataset."""
    digits = "".join(ch for ch in base_nine if ch.isdigit())[:9]
    if len(digits) != 9 or len(set(digits)) == 1:
        raise ValueError("Base de CPF de demonstração inválida")
    for length in (9, 10):
        total = sum(
            int(digit) * weight
            for digit, weight in zip(digits[:length], range(length + 1, 1, -1))
        )
        check = (total * 10) % 11
        digits += str(0 if check == 10 else check)
    return digits


def ensure_super_admin(db: Session) -> bool:
    """Create the first síndico (SUPER_ADMIN) only when there are no users at all."""
    if int(db.scalar(select(func.count()).select_from(User)) or 0) > 0:
        return False

    password = settings.require_super_admin_password()
    admin = User(
        name=settings.super_admin_name,
        email=settings.super_admin_email.lower().strip(),
        password_hash=hash_password(password),
        role="SUPER_ADMIN",
        status="ACTIVE",
    )
    db.add(admin)
    db.add(AppMeta(key="bootstrapped_at", value=_utc_now().isoformat()))
    db.commit()
    logger.info("Síndico (SUPER_ADMIN) created for %s", admin.email)
    return True


def _create_user(
    db: Session,
    *,
    name: str,
    email: str,
    password: str,
    role: str,
    status: str = "ACTIVE",
) -> User:
    user = User(
        name=name,
        email=email.lower(),
        password_hash=hash_password(password),
        role=role,
        status=status,
    )
    db.add(user)
    db.flush()
    return user


def _link(unit: Unit, resident: ResidentProfile, *, relation: str, primary: bool) -> UnitResident:
    return UnitResident(
        unit_id=unit.id,
        resident_id=resident.id,
        relation=relation,
        is_primary=primary,
        moved_in_at=_utc_now() - timedelta(days=400),
    )


def seed_demo(db: Session) -> bool:
    if not settings.seed_demo:
        return False
    if settings.demo_password is None or not settings.demo_password.get_secret_value():
        logger.warning("SEED_DEMO is enabled but DEMO_PASSWORD is missing; skipping demo data.")
        return False
    if int(db.scalar(select(func.count()).select_from(Block)) or 0) > 0:
        return False

    password = settings.demo_password.get_secret_value()
    today = today_in_sao_paulo()

    # --- Structure ---------------------------------------------------------
    block_a = Block(name="Bloco A", address="Rua das Acácias, 120", description="Torre principal")
    block_b = Block(name="Bloco B", address="Rua das Acácias, 140", description="Torre jardim")
    db.add_all([block_a, block_b])
    db.flush()

    units = {
        "A101": Unit(block_id=block_a.id, number="101"),
        "A102": Unit(block_id=block_a.id, number="102"),
        "A201": Unit(block_id=block_a.id, number="201"),
        "A202": Unit(block_id=block_a.id, number="202"),
        "B101": Unit(block_id=block_b.id, number="101"),
        "B102": Unit(block_id=block_b.id, number="102"),
    }
    db.add_all(units.values())
    db.flush()

    spaces = {
        "party": Space(
            name="Salão de festas",
            description="Salão com cozinha equipada e mesas para 60 pessoas.",
            capacity=60,
            location="Térreo do Bloco A",
        ),
        "grill": Space(
            name="Churrasqueira",
            description="Área gourmet com duas churrasqueiras.",
            capacity=30,
            location="Área externa",
        ),
        "court": Space(
            name="Quadra de tênis",
            description="Quadra descoberta com iluminação noturna.",
            capacity=12,
            location="Área de lazer",
        ),
    }
    db.add_all(spaces.values())
    db.flush()

    # --- People ------------------------------------------------------------
    admin_user = _create_user(
        db,
        name="Administrador Héstia",
        email="administrador@hestia.local",
        password=password,
        role="ADMIN",
    )
    porter_user = _create_user(
        db,
        name="Roberto Silva",
        email="portaria@hestia.local",
        password=password,
        role="PORTER",
    )
    db.add(
        Employee(
            name=porter_user.name,
            position="Porteiro",
            phone="(21) 98888-1001",
            status="ACTIVE",
            user_id=porter_user.id,
        )
    )
    db.add_all(
        [
            Employee(name="Equipe de limpeza", position="Auxiliar de limpeza", status="ACTIVE"),
            Employee(name="Marcos Vieira", position="Zelador", phone="(21) 98888-1002", status="ACTIVE"),
        ]
    )

    residents_spec = [
        ("Ana Beatriz Lima", "ana@hestia.local", "529982247", "(21) 99999-0001", "A101", "OWNER"),
        ("Carlos Eduardo Souza", "carlos@hestia.local", "111444777", "(21) 99999-0002", "A102", "TENANT"),
        ("Mariana Alves", "mariana@hestia.local", "123456789", "(21) 99999-0003", "B101", "OWNER"),
        ("Rafael Nunes", "rafael@hestia.local", "987654321", "(21) 99999-0004", "B102", "OWNER"),
        ("Juliana Prado", "juliana@hestia.local", "390533447", "(21) 99999-0005", "A201", "OWNER"),
    ]
    residents: dict[str, User] = {}
    for name, email, cpf_base, phone, unit_key, relation in residents_spec:
        user = _create_user(db, name=name, email=email, password=password, role="RESIDENT")
        profile = ResidentProfile(user_id=user.id, cpf=_cpf(cpf_base), phone=phone)
        db.add(profile)
        db.flush()
        db.add(_link(units[unit_key], profile, relation=relation, primary=True))
        residents[email] = user

    db.add_all(
        [
            Vehicle(plate="BRA1A23", brand="Toyota", model="Corolla", color="Prata", unit_id=units["A101"].id, resident_user_id=residents["ana@hestia.local"].id),
            Vehicle(plate="HST2B34", brand="Honda", model="Civic", color="Preto", unit_id=units["B101"].id, resident_user_id=residents["mariana@hestia.local"].id),
            Vehicle(plate="RJT3C45", brand="Jeep", model="Compass", color="Branco", unit_id=units["A102"].id, resident_user_id=residents["carlos@hestia.local"].id),
        ]
    )

    # --- Operations --------------------------------------------------------
    db.add_all(
        [
            Reservation(
                space_id=spaces["party"].id,
                unit_id=units["A101"].id,
                resident_user_id=residents["ana@hestia.local"].id,
                date=today + timedelta(days=2),
                start_minute=18 * 60,
                end_minute=22 * 60,
                status="CONFIRMED",
                notes="Aniversário de 10 anos da filha.",
                created_by_id=residents["ana@hestia.local"].id,
            ),
            Reservation(
                space_id=spaces["grill"].id,
                unit_id=units["B101"].id,
                resident_user_id=residents["mariana@hestia.local"].id,
                date=today + timedelta(days=1),
                start_minute=12 * 60,
                end_minute=15 * 60,
                status="CONFIRMED",
                notes="Almoço em família.",
                created_by_id=residents["mariana@hestia.local"].id,
            ),
            Reservation(
                space_id=spaces["court"].id,
                unit_id=units["A102"].id,
                resident_user_id=residents["carlos@hestia.local"].id,
                date=today - timedelta(days=3),
                start_minute=7 * 60,
                end_minute=8 * 60,
                status="CANCELLED",
                created_by_id=residents["carlos@hestia.local"].id,
            ),
        ]
    )
    db.add_all(
        [
            VisitorAccess(
                name="Entrega rápida — Mercado Bom Preço",
                kind="SERVICE_PROVIDER",
                unit_id=units["A101"].id,
                entry_at=_utc_now() - timedelta(minutes=25),
                status="IN_PROGRESS",
                created_by_id=porter_user.id,
                created_at=_utc_now() - timedelta(minutes=25),
            ),
            VisitorAccess(
                name="Cláudia Menezes",
                kind="VISITOR",
                unit_id=units["B102"].id,
                entry_at=_utc_now() - timedelta(days=1, hours=3),
                exit_at=_utc_now() - timedelta(days=1, hours=1),
                status="CLOSED",
                created_by_id=porter_user.id,
                created_at=_utc_now() - timedelta(days=1, hours=3),
            ),
        ]
    )
    db.add_all(
        [
            PackageDelivery(
                description="Caixa grande — transportadora Loggi",
                unit_id=units["A101"].id,
                recipient="Ana Beatriz",
                received_at=_utc_now() - timedelta(hours=4),
                status="WAITING",
                created_by_id=porter_user.id,
                created_at=_utc_now() - timedelta(hours=4),
            ),
            PackageDelivery(
                description="Envelope Sedex",
                unit_id=units["B101"].id,
                recipient="Mariana Alves",
                received_at=_utc_now() - timedelta(days=1),
                status="WAITING",
                created_by_id=porter_user.id,
                created_at=_utc_now() - timedelta(days=1),
            ),
            PackageDelivery(
                description="Sacola de farmácia",
                unit_id=units["A102"].id,
                recipient="Carlos Eduardo",
                received_at=_utc_now() - timedelta(days=2),
                picked_up_at=_utc_now() - timedelta(days=1, hours=20),
                status="PICKED_UP",
                created_by_id=porter_user.id,
                created_at=_utc_now() - timedelta(days=2),
            ),
        ]
    )
    db.add_all(
        [
            MaintenanceRequest(
                title="Lâmpada queimada no corredor do 2º andar",
                description="A luminária entre as unidades 201 e 202 está apagada.",
                location="Bloco A — 2º andar",
                status="OPEN",
                opened_at=_utc_now() - timedelta(hours=6),
                created_by_id=porter_user.id,
                updated_at=_utc_now() - timedelta(hours=6),
            ),
            MaintenanceRequest(
                title="Portão da garagem com ruído",
                description="O portão está fazendo ruído ao abrir. Necessário lubrificar o trilho.",
                location="Garagem — acesso principal",
                status="IN_PROGRESS",
                opened_at=_utc_now() - timedelta(days=1),
                created_by_id=porter_user.id,
                updated_at=_utc_now() - timedelta(hours=2),
            ),
            MaintenanceRequest(
                title="Vazamento no banheiro do salão",
                description="Vazamento reparado pela equipe hidráulica.",
                location="Salão de festas",
                status="DONE",
                opened_at=_utc_now() - timedelta(days=6),
                closed_at=_utc_now() - timedelta(days=5),
                created_by_id=porter_user.id,
                updated_at=_utc_now() - timedelta(days=5),
            ),
        ]
    )

    # --- Communication -----------------------------------------------------
    db.add_all(
        [
            Notice(
                title="Manutenção programada do elevador",
                body=(
                    "O elevador do Bloco A passará por manutenção preventiva na próxima terça-feira, "
                    "das 9h às 12h. Pedimos a colaboração de todos."
                ),
                category="Manutenção",
                status="PUBLISHED",
                published_at=_utc_now() - timedelta(hours=8),
                author_id=admin_user.id,
            ),
            Notice(
                title="Assembleia ordinária",
                body=(
                    "A assembleia ordinária acontecerá no salão de festas às 19h. "
                    "A pauta inclui o orçamento anual e a revisão da taxa condominial."
                ),
                category="Assembleia",
                status="PUBLISHED",
                published_at=_utc_now() - timedelta(days=1),
                author_id=admin_user.id,
            ),
            Notice(
                title="Regras de uso da churrasqueira",
                body="Reservas até 22h. A limpeza do espaço é de responsabilidade do morador.",
                category="Convivência",
                status="PUBLISHED",
                published_at=_utc_now() - timedelta(days=4),
                author_id=admin_user.id,
            ),
            Notice(
                title="Rascunho — campanha de doação",
                body="Texto em elaboração para a campanha de doações de inverno.",
                category="Comunidade",
                status="DRAFT",
                author_id=admin_user.id,
            ),
        ]
    )

    announcement = Notification(
        title="Nova área de lazer liberada",
        body="A quadra de tênis foi reformada e já está disponível para reservas.",
        audience="ALL",
        created_by_id=admin_user.id,
        created_at=_utc_now() - timedelta(hours=5),
    )
    residents_only = Notification(
        title="Atualização de cadastro",
        body="Confira seus dados no painel e mantenha o telefone atualizado.",
        audience="RESIDENTS",
        created_by_id=admin_user.id,
        created_at=_utc_now() - timedelta(days=1),
    )
    direct = Notification(
        title="Sua encomenda chegou",
        body="Há uma caixa aguardando retirada na portaria.",
        audience="USER",
        recipient_id=residents["ana@hestia.local"].id,
        created_by_id=porter_user.id,
        created_at=_utc_now() - timedelta(hours=3),
    )
    db.add_all([announcement, residents_only, direct])
    db.flush()
    # Ana already read the general announcement.
    db.add(
        NotificationRead(
            notification_id=announcement.id,
            user_id=residents["ana@hestia.local"].id,
            read_at=_utc_now() - timedelta(hours=4),
        )
    )

    db.commit()
    logger.info("Demo dataset created")
    return True


def initialize_system() -> None:
    with SessionLocal() as db:
        created = ensure_super_admin(db)
        seeded = seed_demo(db)
    if not created:
        logger.info("Existing installation detected; no bootstrap changes were made")
    if not seeded:
        logger.info("Demo seed skipped")
