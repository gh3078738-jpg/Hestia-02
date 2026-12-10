import type { Role } from '@/types';

/** Roles allowed to change structure, residents and communication. */
export const ADMIN_ROLES: Role[] = ['ADMIN', 'SUPER_ADMIN'];

/** Staff can read operational data and work the front desk. */
export const STAFF_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'PORTER'];

export function isAdmin(role: Role | undefined): boolean {
  return role !== undefined && ADMIN_ROLES.includes(role);
}

export function isSuperAdmin(role: Role | undefined): boolean {
  return role === 'SUPER_ADMIN';
}

export function isStaff(role: Role | undefined): boolean {
  return role !== undefined && STAFF_ROLES.includes(role);
}

export function isResident(role: Role | undefined): boolean {
  return role === 'RESIDENT';
}
