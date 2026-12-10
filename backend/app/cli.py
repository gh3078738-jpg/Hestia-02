"""Command-line operations used by `scripts/backend.mjs` and by operators."""

from __future__ import annotations

import argparse
import sqlite3
from datetime import datetime

from app.bootstrap import initialize_system, seed_demo
from app.core.config import BACKEND_DIR, settings
from app.db.session import SessionLocal, run_migrations, sqlite_database_path
from app.core.logging import configure_logging


def cmd_init() -> int:
    run_migrations()
    initialize_system()
    print(f"Banco pronto. Síndico principal: {settings.super_admin_email}")
    return 0


def cmd_seed() -> int:
    run_migrations()
    with SessionLocal() as db:
        inserted = seed_demo(db)
    print("Dados de demonstração inseridos." if inserted else "Nada a inserir (banco não vazio ou seed desativado).")
    return 0


def cmd_backup() -> int:
    """Consistent SQLite backup using the online backup API."""
    if not settings.is_sqlite:
        print("O comando de backup implementa apenas SQLite.")
        return 2

    source = sqlite_database_path()
    if not source.exists():
        print(f"Banco não encontrado em {source}.")
        return 2

    destination_dir = BACKEND_DIR / "backups"
    destination_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    destination = destination_dir / f"hestia-{stamp}.db"

    with sqlite3.connect(source) as source_db, sqlite3.connect(destination) as target_db:
        source_db.backup(target_db)
    print(f"Backup criado em {destination}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Héstia API maintenance commands")
    parser.add_argument(
        "command",
        choices=["init", "seed", "backup"],
        help="init: migrate + bootstrap; seed: demo data; backup: copy SQLite database",
    )
    return parser


def main() -> int:
    configure_logging()
    args = build_parser().parse_args()
    if args.command == "init":
        return cmd_init()
    if args.command == "seed":
        return cmd_seed()
    return cmd_backup()


if __name__ == "__main__":
    raise SystemExit(main())
