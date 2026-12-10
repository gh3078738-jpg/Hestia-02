# Héstia

Gestão de condomínio com clareza, cuidado e segurança.

O Héstia reúne em um só lugar o dia a dia de um condomínio: moradores, funcionários,
estrutura, reservas, visitantes, encomendas, manutenção, veículos, avisos,
notificações, administradores e auditoria. A interface é em português, feita para
desktop e celular, e a API aplica as mesmas permissões que a interface mostra.

- **Síndico** (`SUPER_ADMIN`) — acesso total, cria administradores e vê a auditoria.
- **Administrador** — gestão do condomínio, sem criar contas de síndico nem ver auditoria.
- **Portaria** — rotina de portaria (visitantes, encomendas, reservas, manutenção).
- **Morador** — seus dados, reservas, encomendas, avisos, veículos e notificações.

## Stack

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query/Table, Tailwind CSS 4, Radix UI, Sonner |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2, Alembic, Pydantic 2, Argon2id, JWT em cookie `HttpOnly` |
| Banco | SQLite por padrão; qualquer URL SQLAlchemy (ex.: PostgreSQL) |
| Testes | Vitest + Testing Library, Pytest, Playwright |
| Qualidade | Biome (lint/format), `tsc --noEmit` |

## Pré-requisitos

- Node.js **22+**
- pnpm **11.25+** (`corepack enable` ou `npm i -g pnpm@11.25.0`)
- Python **3.11+**

## Rodando localmente

```bash
pnpm install
pnpm setup      # cria backend/.venv, instala a API, gera segredos e popula o banco
pnpm dev:all    # frontend em http://localhost:3000 e API em http://localhost:4000
```

`pnpm setup` cria `backend/.env` com segredos aleatórios, aplica as migrações e
insere os dados de demonstração. As senhas geradas aparecem no terminal — guarde-as.
O `.env` **nunca** deve ser versionado.

Para rodar separadamente:

```bash
pnpm dev        # só o frontend (Vite faz proxy de /api para :4000)
pnpm dev:api    # só a API
```

### Contas de demonstração

| Conta | Perfil |
| --- | --- |
| `admin@hestia.local` | Síndico (senha em `SUPER_ADMIN_PASSWORD`) |
| `administrador@hestia.local` | Administrador |
| `portaria@hestia.local` | Portaria |
| `ana@hestia.local`, `carlos@hestia.local`, `mariana@hestia.local` | Moradores |

As contas de demonstração usam a senha `DEMO_PASSWORD` definida em `backend/.env`.

## Variáveis de ambiente

Copie `.env.example` para `backend/.env` (ou deixe o `pnpm setup` fazer isso) e
ajuste os valores. As principais:

| Variável | Para que serve |
| --- | --- |
| `ENVIRONMENT` | `development`, `test` ou `production` |
| `DATABASE_URL` | SQLite (padrão) ou PostgreSQL (`postgresql+psycopg://...`) |
| `JWT_SECRET` | segredo com 32+ caracteres; o setup gera um |
| `FRONTEND_ORIGIN` | origem liberada no CORS (ex.: `http://localhost:3000`) |
| `COOKIE_SECURE` | `true` atrás de HTTPS em produção |
| `SUPER_ADMIN_*` | primeira conta de síndico criada quando o banco está vazio |
| `SEED_DEMO` / `DEMO_PASSWORD` | dados e senha das contas de demonstração |
| `AUTO_MIGRATE` | aplica migrações ao iniciar a API |

## Scripts

```bash
pnpm dev            # frontend (Vite)
pnpm dev:api        # API (FastAPI + reload)
pnpm dev:all        # os dois juntos
pnpm setup          # ambiente do backend + banco + seed
pnpm typecheck      # TypeScript
pnpm lint           # Biome
pnpm format         # Biome com escrita
pnpm test           # testes do frontend (Vitest)
pnpm test:api       # testes do backend (Pytest)
pnpm test:e2e       # Playwright (veja e2e/README.md)
pnpm build          # build de produção do frontend
pnpm db:migrate     # aplica migrações
pnpm db:backup      # backup do SQLite
```

## Testes

- **Frontend:** `pnpm test` — regras de formatação, permissões, guardas de rota, cliente HTTP e login.
- **Backend:** `pnpm test:api` — validações, autenticação, RBAC, reservas, seed e notificações.
- **E2E:** `pnpm test:e2e` — fluxos reais no navegador. Precisa de banco de demonstração e das
  variáveis `E2E_ADMIN_PASSWORD` / `E2E_DEMO_PASSWORD`. Veja `e2e/README.md`.

## Produção (sem Docker)

O frontend compilado é servido pela própria API, então tudo fica na mesma origem
(cookie de sessão e CSRF funcionam sem CORS nem proxy).

```bash
# 1. build do frontend -> ./dist
pnpm install
pnpm build

# 2. backend
cd backend
python -m venv .venv
. .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -e .[postgres]    # use -e . se for ficar no SQLite
cp ../.env.example .env       # preencha os segredos e a URL do banco
python -m app.cli init        # migra + cria o síndico + seed
uvicorn app.main:app --host 0.0.0.0 --port 4000
```

Com `DATABASE_URL` apontando para PostgreSQL, use `?sslmode=require` e
`postgresql+psycopg://`. Em produção, defina `ENVIRONMENT=production`,
`COOKIE_SECURE=true` e `FRONTEND_ORIGIN` igual à URL pública. A API monta o
`dist/` da raiz do projeto automaticamente; sem ele, só as rotas `/api` respondem.

## Estrutura do projeto

```text
backend/            API FastAPI, modelos, schemas, serviços, migrações e testes
e2e/                testes de ponta a ponta (Playwright)
public/             logo e animações da tela de login
scripts/            setup do backend e geradores das animações
src/                frontend React (features, componentes, hooks e lib)
dist/               build do frontend (gerado por `pnpm build`)
```

---

# Mapa do código — Héstia

Atualizado em 10/12/2026.

Como usar: os caminhos são relativos à raiz do projeto. Os números de linha
correspondem ao código nesta data; se mudarem, procure pelo nome da função ou
da classe dentro do arquivo indicado.

## 1. Validações (CPF, senha, placa, e-mail, horário)

Arquivo principal:
`backend/app/core/validation.py`

| Função | Linha | O que faz |
| --- | --- | --- |
| `validate_cpf` | 41 | valida os 2 dígitos do CPF e devolve só números |
| `validate_password_strength` | 56 | mínimo 10, máximo 128, letras e números |
| `validate_email_address` | 24 | e-mail (aceita `.local` de instalação offline) |
| `normalize_plate` | 66 | placa no formato `AAA1A23` ou `AAA1234` |
| `parse_time_to_minutes` | 73 | `"HH:MM"` vira minutos |
| `minutes_to_time` | 80 | minutos vira `"HH:MM"` |
| `today_in_sao_paulo` | 84 | data atual no fuso de São Paulo |
| `naive_utc_now` / `iso_utc` | 88/93 | tratamento de datas UTC |

Onde `validate_cpf` é usado:

- `backend/app/schemas/users.py:96` → `ResidentCreate.check_cpf`
- `backend/app/schemas/users.py:120` → `ResidentUpdate.check_cpf`

Onde `validate_password_strength` é usado:

- `backend/app/schemas/auth.py:44` → troca de senha
- `backend/app/schemas/users.py:42` → criação de administrador
- `backend/app/schemas/users.py:57` → redefinição de senha de administrador
- `backend/app/schemas/users.py:104` → criação de morador
- `backend/app/schemas/users.py:168` → redefinição de senha de morador

Onde `normalize_plate` é usado:

- `backend/app/schemas/operations.py:191` → criação de veículo
- `backend/app/schemas/operations.py:204` → atualização de veículo

Testes de validação: `backend/tests/test_validation.py`

## 2. Autenticação e segurança

`backend/app/core/security.py`

| Função | Linha | O que faz |
| --- | --- | --- |
| `hash_password` | 29 | Argon2id |
| `verify_password` | 33 | confere a senha |
| `create_access_token` | 40 | JWT no cookie `HttpOnly` |
| `decode_access_token` | 54 | valida o JWT |
| `new_csrf_token` | 64 | gera o token CSRF |
| `constant_time_equal` | 68 | comparação em tempo constante |
| `set_csrf_cookie` | 72 | grava o cookie CSRF |
| `set_session_cookies` | 85 | grava os cookies de sessão |
| `clear_session_cookies` | 108 | limpa os cookies |

`backend/app/api/routes/auth.py` — endpoints `/api/auth/*`

| Função | Linha | Rota |
| --- | --- | --- |
| `issue_csrf` | 34 | `GET /api/auth/csrf` |
| `login` | 46 | `POST /api/auth/login` |
| `logout` | 95 | `POST /api/auth/logout` |
| `me` | 115 | `GET /api/auth/me` |
| `change_password` | 126 | `POST /api/auth/change-password` |

- `backend/app/core/rate_limit.py` — `LoginThrottle` (linha 20): 5 falhas em 15 minutos.
- `backend/app/core/middleware.py` — `SecurityHeadersMiddleware` (linha 17): CSP, `X-Frame-Options` etc.; `CsrfMiddleware` (linha 34): valida `X-CSRF-Token`.
- `backend/app/core/errors.py` — `ApiError` (linha 27), `register_error_handlers` (linha 36).

## 3. Permissões / perfis (síndico, admin, portaria, morador)

`backend/app/core/enums.py` — `Role` (linha 12): `SUPER_ADMIN` = "Síndico" no frontend, `ADMIN`, `PORTER`, `RESIDENT`.

`backend/app/core/permissions.py`

| Função | Linha |
| --- | --- |
| `is_admin` | 9 |
| `is_super_admin` | 13 |
| `is_porter` | 17 |
| `is_resident` | 21 |

`backend/app/api/deps.py`

| Função | Linha | O que faz |
| --- | --- | --- |
| `get_client_ip` | 18 | IP do cliente |
| `get_current_user` | 26 | lê o cookie e valida a sessão |
| `require_roles` | 46 | cria dependência por perfil |
| `require_admin` | 58 | `ADMIN` + `SUPER_ADMIN` |
| `require_super_admin` | 59 | só síndico |
| `require_staff` | 60 | síndico + admin + portaria |

Frontend:

- `src/lib/permissions.ts` — `ADMIN_ROLES` (linha 4), `STAFF_ROLES` (7), `isAdmin` (9), `isSuperAdmin` (13, é o síndico), `isStaff` (17), `isResident` (21).
- `src/app/guards.tsx` — `RequireAuth` (11), `RedirectIfAuthenticated` (28), `RequireRole` (49), `RequireStaff` (58).

## 4. Servidor e configuração

- `backend/app/main.py` — `lifespan` (linha 28): migrações no boot e logs; `create_app` (37): cria o FastAPI e monta o frontend.
- `backend/app/static_files.py` — `SPAStaticFiles` (linha 17): serve o React e faz fallback para `index.html` em rotas do cliente.
- `backend/app/core/config.py` — `Settings` (linha 20): variáveis de ambiente; `get_settings` (90).
- `backend/app/core/logging.py` — `configure_logging` (linha 11).
- `backend/app/api/routes/__init__.py` — `api_router` com prefixo `/api`.
- Documentação automática em desenvolvimento: `http://127.0.0.1:4000/api/docs`.

## 5. Banco de dados e migrações

`backend/app/db/session.py`

| Função | Linha | O que faz |
| --- | --- | --- |
| `engine` | 20 | conexão SQLAlchemy |
| `SessionLocal` | 38 | fábrica de sessões |
| `get_db` | 41 | dependência do FastAPI |
| `run_migrations` | 49 | executa o Alembic |
| `sqlite_database_path` | 57 | caminho do SQLite |

`backend/app/db/base.py` — `Base`, `TimestampMixin`, `new_id`.

Modelos SQLAlchemy:

- `backend/app/db/models/user.py` — `User` (18), `ResidentProfile` (44), `UnitResident` (60), `Employee` (91).
- `backend/app/db/models/property.py` — `Block` (17), `Unit` (29), `Space` (52).
- `backend/app/db/models/operations.py` — `Reservation` (18), `VisitorAccess` (46), `PackageDelivery` (64), `MaintenanceRequest` (82), `Vehicle` (101).
- `backend/app/db/models/communication.py` — `Notice` (17), `Notification` (32), `NotificationRead` (51).
- `backend/app/db/models/audit.py` — `AuditLog` (17), `AppMeta` (33).

Migrações: `backend/alembic/versions/`; configuração em `backend/alembic/env.py`.

Primeiro síndico e dados de demonstração:

- `backend/app/bootstrap.py` — `ensure_super_admin` (63), `seed_demo` (114), `initialize_system` (427).
- `backend/app/cli.py` — `cmd_init` (15, `python -m app.cli init`), `cmd_seed` (22), `cmd_backup` (30).

## 6. Regras de negócio (services)

| Arquivo | Funções principais |
| --- | --- |
| `backend/app/services/audit.py` | `record_audit` (17): grava o histórico de ações |
| `backend/app/services/dashboard.py` | `notification_visibility` (35), `unread_notifications_count` (50), `build_dashboard` (70): painel conforme o perfil |
| `backend/app/services/notifications.py` | `notify` (15), `notify_staff` (37), `notify_unit_residents` (51) |
| `backend/app/services/reservations.py` | `reservation_write_lock` (25), `ensure_space_available` (39): impede conflito de horário, `create_reservation` (53), `cancel_reservation` (103) |
| `backend/app/services/resident_units.py` | `resident_primary_unit` (17) |
| `backend/app/services/serializers.py` | converte modelos do banco nas respostas da API: `serialize_user` (62), `serialize_session_user` (74), `serialize_resident` (86), `serialize_reservation` (114), `serialize_visitor` (132), `serialize_package` (145), `serialize_maintenance` (158), `serialize_vehicle` (173), `serialize_notice` (186), `serialize_notification` (200) |

## 7. API (endpoints)

Arquivo que junta tudo: `backend/app/api/routes/__init__.py`.

| Arquivo | Prefixo |
| --- | --- |
| `auth.py` | `/api/auth/*` |
| `dashboard.py` | `/api/dashboard` |
| `users.py` | `/api/users` |
| `admins.py` | `/api/admins` (só síndico) |
| `residents.py` | `/api/residents` |
| `employees.py` | `/api/employees` |
| `blocks.py` | `/api/blocks` |
| `units.py` | `/api/units` |
| `spaces.py` | `/api/spaces` |
| `reservations.py` | `/api/reservations` |
| `visitors.py` | `/api/visitors` |
| `packages.py` | `/api/packages` |
| `maintenance.py` | `/api/maintenance` |
| `vehicles.py` | `/api/vehicles` |
| `notices.py` | `/api/notices` |
| `notifications.py` | `/api/notifications` |
| `audit.py` | `/api/audit-logs` (só síndico) |
| `health.py` | `/api/health` |

Handlers principais:

- `auth.login` — `backend/app/api/routes/auth.py:46`
- `residents.create_resident` — `backend/app/api/routes/residents.py:190`
- `reservations.book` — `backend/app/api/routes/reservations.py:99`
- `admins.create_admin` — `backend/app/api/routes/admins.py:57`
- `dashboard.get_dashboard` — `backend/app/api/routes/dashboard.py:18`
- `health.health` — `backend/app/api/routes/health.py:17`

## 8. Validação de entrada (schemas)

`backend/app/schemas/`

- `common.py` — `Email` (linha 19): valida e normaliza e-mail.
- `auth.py` — `LoginInput` e `ChangePasswordInput`.
- `users.py` — `AdminCreate/Update`, `ResidentCreate/Update` (CPF e senha).
- `property.py` — `Block`, `Unit`, `Space`.
- `operations.py` — `Reservation`, `Visitor`, `Package`, `Maintenance`, `Vehicle` (placa).
- `communication.py` — `Notice` e `Notification`.
- `dashboard.py` — resposta do painel.
- `audit.py` — resposta da auditoria.

## 9. Frontend

Entrada e rotas:

- `src/main.tsx` — inicialização do React.
- `src/App.tsx` — rotas da aplicação (`App` na linha 31).
- `src/app/providers.tsx` — providers globais (`AppProviders` na linha 33) e o `Toaster` do Sonner.
- `src/app/navigation.tsx` — menu lateral: `navSections` (38), `navForRole` (84), `findNavItem` (94).
- `src/app/use-auth.tsx` — login, logout e sessão: `AuthProvider` (46), `useAuth` (86), `useSessionCache` (95).

Cliente HTTP — `src/lib/api.ts`:

- `ApiError` (16), `refreshCsrf` (42), `setCsrfToken` (53), `withQuery` (119), `api.get/post/patch/put/delete` (131).

Formatação e rótulos:

- `src/lib/format.ts` — `roleLabels` (13, `SUPER_ADMIN = "Síndico"`), `statusLabels` (20), `statusTone` (79), `formatDateTime` (110), `formatDateTimeLong` (133), `auditActionLabel` (169), `formatCpf` (209).
- `src/lib/utils.ts` — `cn` (5), `emptyToNull` (10), `splitList` (16).

Listas e tabelas:

- `src/hooks/use-list.ts` — `useDebouncedValue` (8), `usePagedQuery` (21), `useReference` (34).
- `src/components/data/data-table.tsx` — `DataTable` (29), `Pagination` (176), `SearchInput` (221), `EmptyState` (243).
- `src/components/data/status-badge.tsx` — `StatusBadge` (11).

Layout:

- `src/components/layout/app-shell.tsx` — `AppShell` (135), `PageContainer` (207).
- `src/components/layout/mobile-nav.tsx` — `MobileNav` (52).
- `src/components/layout/notification-bell.tsx` — `NotificationBell` (22).
- `src/components/ui/` — `primitives`, `dialog`, `dropdown-menu`, `feedback`.

Telas (uma pasta por módulo em `src/features/`):

- `auth/login-page.tsx` — login.
- `auth/account-page.tsx` — minha conta.
- `dashboard/` — painel.
- `residents/` — moradores.
- `employees/` — funcionários.
- `structure/` — blocos, unidades e espaços.
- `reservations/` — reservas.
- `visitors/` — visitantes.
- `packages/` — encomendas.
- `maintenance/` — manutenção.
- `vehicles/` — veículos.
- `notices/` — avisos.
- `notifications/` — notificações.
- `admins/` — administradores (só síndico).
- `audit/` — auditoria (só síndico).
- `errors/not-found-page.tsx` — página 404.

Tipos compartilhados: `src/types/index.ts` (`Role` na linha 8 e demais tipos da API).

## 10. Testes

Frontend (Vitest):

- `src/**/*.test.ts(x)`
- `src/lib/format.test.ts` — formatação (inclui CPF).
- `src/lib/permissions.test.ts` — permissões.
- `src/app/guards.test.tsx` — guardas de rota.
- `src/lib/api.test.ts` — cliente HTTP.
- `src/features/auth/*.test.*` — login e tour.

Backend (Pytest):

- `backend/tests/test_validation.py` — CPF, senha, placa etc.
- `backend/tests/test_auth.py` — login e sessão.
- `backend/tests/test_rbac.py` — permissões por perfil.
- `backend/tests/test_reservations.py` — regras de reserva.
- `backend/tests/test_seed.py` — síndico e dados de demo.
- `backend/tests/test_notifications.py` — notificações.

E2E (Playwright):

- `e2e/auth.e2e.ts`
- `e2e/permissions.e2e.ts`
- `e2e/core-flows.e2e.ts`
- `e2e/mobile.e2e.ts`
- `e2e/helpers.ts`

## 11. Onde mudar coisas comuns

| O que mudar | Onde |
| --- | --- |
| Regra de CPF | `backend/app/core/validation.py:41` |
| Mensagem de erro do CPF | `backend/app/core/validation.py:45` |
| Regra de senha | `backend/app/core/validation.py:56` |
| Rótulo "Síndico"/"Administrador" | `src/lib/format.ts:13` |
| Quem pode criar administradores | `backend/app/api/deps.py:59` e `backend/app/api/routes/admins.py` |
| Menu Administradores/Auditoria | `src/app/navigation.tsx:70-81` e `src/App.tsx:109-124` |
| Adicionar campo em morador | `backend/app/schemas/users.py`, `backend/app/db/models/user.py`, `backend/app/services/serializers.py` |
| Adicionar endpoint | `backend/app/api/routes/<modulo>.py` e registrar em `backend/app/api/routes/__init__.py` |
| Adicionar tela | `src/features/<modulo>/`, rota em `src/App.tsx`, item em `src/app/navigation.tsx` |
| Alterar dados de demonstração | `backend/app/bootstrap.py:114` (`seed_demo`) |
| Deploy | seção **Produção** deste README e `backend/app/static_files.py` |

## 12. Comandos úteis

| Comando | O que faz |
| --- | --- |
| `pnpm dev:all` | frontend + API |
| `pnpm test` | testes do frontend (Vitest) |
| `pnpm test:api` | testes do backend (Pytest) |
| `pnpm typecheck` | TypeScript |
| `pnpm lint` | Biome |
| `pnpm build` | build de produção |
| `pnpm test:e2e` | Playwright |
| `pnpm db:migrate` | migrações |
| `pnpm db:backup` | backup do SQLite |

## Observação final

Os números de linha podem mudar com o tempo. Se o arquivo tiver sido alterado,
procure pelo nome da função/classe indicado; o caminho do arquivo continua sendo
o mesmo.
