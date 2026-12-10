import { describe, expect, it } from 'vitest';

import { isAdmin, isResident, isStaff, isSuperAdmin } from './permissions';

describe('role predicates', () => {
  it('treats administrators and the síndico as admins', () => {
    expect(isAdmin('ADMIN')).toBe(true);
    expect(isAdmin('SUPER_ADMIN')).toBe(true);
    expect(isAdmin('PORTER')).toBe(false);
    expect(isAdmin('RESIDENT')).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
  });

  it('identifies only the síndico', () => {
    expect(isSuperAdmin('SUPER_ADMIN')).toBe(true);
    expect(isSuperAdmin('ADMIN')).toBe(false);
    expect(isSuperAdmin(undefined)).toBe(false);
  });

  it('includes porters in the staff group', () => {
    expect(isStaff('PORTER')).toBe(true);
    expect(isStaff('ADMIN')).toBe(true);
    expect(isStaff('SUPER_ADMIN')).toBe(true);
    expect(isStaff('RESIDENT')).toBe(false);
    expect(isStaff(undefined)).toBe(false);
  });

  it('identifies residents', () => {
    expect(isResident('RESIDENT')).toBe(true);
    expect(isResident('PORTER')).toBe(false);
  });
});
