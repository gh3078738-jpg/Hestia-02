import {
  Bell,
  Building2,
  CalendarDays,
  Car,
  DoorOpen,
  LayoutDashboard,
  Megaphone,
  Package,
  ScrollText,
  ShieldCheck,
  Trees,
  UserCheck,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { ADMIN_ROLES, STAFF_ROLES } from '@/lib/permissions';
import type { Role } from '@/types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  end?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

const ALL_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'PORTER', 'RESIDENT'];

export const navSections: NavSection[] = [
  {
    label: 'Visão geral',
    items: [{ to: '/', label: 'Painel', icon: LayoutDashboard, roles: ALL_ROLES, end: true }],
  },
  {
    label: 'Gestão',
    items: [
      { to: '/moradores', label: 'Moradores', icon: Users, roles: ADMIN_ROLES },
      { to: '/funcionarios', label: 'Funcionários', icon: UserCog, roles: STAFF_ROLES },
      { to: '/estrutura/blocos', label: 'Blocos', icon: Building2, roles: STAFF_ROLES },
      { to: '/estrutura/unidades', label: 'Unidades', icon: DoorOpen, roles: STAFF_ROLES },
      { to: '/estrutura/espacos', label: 'Espaços', icon: Trees, roles: ALL_ROLES },
    ],
  },
  {
    label: 'Operação',
    items: [
      { to: '/reservas', label: 'Reservas', icon: CalendarDays, roles: ALL_ROLES },
      { to: '/visitantes', label: 'Visitantes', icon: UserCheck, roles: STAFF_ROLES },
      { to: '/encomendas', label: 'Encomendas', icon: Package, roles: ALL_ROLES },
      { to: '/manutencao', label: 'Manutenção', icon: Wrench, roles: STAFF_ROLES },
      { to: '/veiculos', label: 'Veículos', icon: Car, roles: ALL_ROLES },
    ],
  },
  {
    label: 'Comunicação',
    items: [
      { to: '/avisos', label: 'Avisos', icon: Megaphone, roles: ALL_ROLES },
      { to: '/notificacoes', label: 'Notificações', icon: Bell, roles: ALL_ROLES },
    ],
  },
  {
    label: 'Sistema',
    items: [
      {
        to: '/administradores',
        label: 'Administradores',
        icon: ShieldCheck,
        roles: ['SUPER_ADMIN'],
      },
      { to: '/auditoria', label: 'Auditoria', icon: ScrollText, roles: ['SUPER_ADMIN'] },
    ],
  },
];

export function navForRole(role: Role): NavSection[] {
  return navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((section) => section.items.length > 0);
}

/** Longest matching path, used by the top bar and document title. */
export function findNavItem(pathname: string): NavItem | undefined {
  const items = navSections.flatMap((section) => section.items);
  return items
    .filter((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
