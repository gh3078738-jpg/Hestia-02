/**
 * Portuguese presentation helpers.
 *
 * The API speaks English codes on purpose. Every user-facing translation is
 * kept here so the backend remains a predictable, testable contract.
 */

import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type LabelMap = Record<string, string>;

export const roleLabels: LabelMap = {
  SUPER_ADMIN: 'Síndico',
  ADMIN: 'Administrador',
  PORTER: 'Portaria',
  RESIDENT: 'Morador',
};

export const statusLabels: LabelMap = {
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
};

export const occupancyLabels: LabelMap = {
  OCCUPIED: 'Ocupada',
  AVAILABLE: 'Disponível',
  INACTIVE: 'Inativa',
};

export const relationLabels: LabelMap = {
  OWNER: 'Proprietário',
  TENANT: 'Inquilino',
  DEPENDENT: 'Dependente',
};

export const reservationLabels: LabelMap = {
  CONFIRMED: 'Confirmada',
  PENDING: 'Pendente',
  CANCELLED: 'Cancelada',
};

export const visitorLabels: LabelMap = {
  IN_PROGRESS: 'No condomínio',
  CLOSED: 'Encerrada',
};

export const visitorKindLabels: LabelMap = {
  VISITOR: 'Visitante',
  SERVICE_PROVIDER: 'Prestador de serviço',
};

export const packageLabels: LabelMap = {
  WAITING: 'Aguardando retirada',
  PICKED_UP: 'Retirada',
};

export const maintenanceLabels: LabelMap = {
  OPEN: 'Aberto',
  IN_PROGRESS: 'Em andamento',
  DONE: 'Concluído',
};

export const noticeLabels: LabelMap = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicado',
};

export const audienceLabels: LabelMap = {
  ALL: 'Todos',
  RESIDENTS: 'Moradores',
  PORTERS: 'Portaria',
  ADMINS: 'Administração',
  USER: 'Pessoa específica',
};

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'neutral';

export function statusTone(status: string): Tone {
  switch (status) {
    case 'ACTIVE':
    case 'CONFIRMED':
    case 'PICKED_UP':
    case 'DONE':
    case 'PUBLISHED':
    case 'OCCUPIED':
      return 'green';
    case 'PENDING':
    case 'WAITING':
    case 'OPEN':
    case 'IN_PROGRESS':
      return 'amber';
    case 'INACTIVE':
    case 'CANCELLED':
    case 'CLOSED':
      return 'neutral';
    default:
      return 'blue';
  }
}

function parse(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : '—';
}

export function formatDate(value: string | null | undefined): string {
  const date = parse(value);
  return date ? format(date, 'dd/MM/yyyy', { locale: ptBR }) : '—';
}

export function formatDateLong(value: string | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "EEEE, d 'de' MMMM", { locale: ptBR }) : '—';
}

export function formatRelative(value: string | null | undefined): string {
  const date = parse(value);
  if (!date) {
    return '—';
  }
  return formatDistanceToNow(date, { addSuffix: true, locale: ptBR });
}

export function formatDateTimeLong(value: string | null | undefined): string {
  const date = parse(value);
  return date ? format(date, "d 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR }) : '—';
}

/** Reservation dates are plain `yyyy-MM-dd` strings, not UTC instants. */
export function formatDayMonth(value: string): string {
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? value : format(date, 'dd/MM', { locale: ptBR });
}

export function weekday(value: string): string {
  const date = parseISO(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const name = format(date, 'EEEE', { locale: ptBR });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Three-letter weekday for compact date chips, e.g. "seg". */
export function weekdayShort(value: string): string {
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? '' : format(date, 'EEE', { locale: ptBR }).replace('.', '');
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Humanize an audit action such as `resident.created`. */
export function auditActionLabel(action: string): string {
  const parts = action.split('.');
  const verbs: LabelMap = {
    created: 'criou',
    updated: 'atualizou',
    deleted: 'removeu',
    deactivated: 'desativou',
    login: 'entrou',
    logout: 'saiu',
    password_reset: 'redefiniu a senha',
    linked: 'vinculou',
    unlinked: 'desvinculou',
  };
  const entities: LabelMap = {
    resident: 'morador',
    employee: 'funcionário',
    admin: 'administrador',
    block: 'bloco',
    unit: 'unidade',
    space: 'espaço',
    reservation: 'reserva',
    visitor: 'visitante',
    package: 'encomenda',
    maintenance: 'chamado',
    vehicle: 'veículo',
    notice: 'aviso',
    notification: 'notificação',
    auth: 'sessão',
    user: 'usuário',
  };
  const entity = entities[parts[0] ?? ''] ?? parts[0] ?? action;
  const verb = verbs[parts[1] ?? ''] ?? parts.slice(1).join(' ');
  return `${entity} · ${verb}`;
}

export function truncate(value: string, length = 80): string {
  return value.length > length ? `${value.slice(0, length).trimEnd()}…` : value;
}

/** Display a stored CPF (digits only) as `000.000.000-00`. */
export function formatCpf(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11) {
    return value;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}
