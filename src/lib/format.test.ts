import { describe, expect, it } from 'vitest';

import {
  auditActionLabel,
  formatCpf,
  formatDate,
  formatDateTime,
  formatDayMonth,
  initials,
  statusTone,
  truncate,
  weekday,
} from './format';

describe('date formatting', () => {
  it('formats a plain date as day/month/year', () => {
    expect(formatDate('2026-12-05')).toBe('05/12/2026');
    expect(formatDate('2026-01-09')).toBe('09/01/2026');
  });

  it('formats a timestamp with a Portuguese connector', () => {
    expect(formatDateTime('2026-12-05T12:00:00')).toBe('05/12/2026 às 12:00');
  });

  it('returns an em dash for missing or invalid values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });

  it('formats reservation days and weekdays', () => {
    expect(formatDayMonth('2026-12-05')).toBe('05/12');
    expect(weekday('2026-12-05')).toMatch(/sábado/i);
    expect(formatDayMonth('invalid')).toBe('invalid');
    expect(weekday('invalid')).toBe('');
  });
});

describe('initials', () => {
  it('uses the first letter of the first two names', () => {
    expect(initials('Ana Beatriz Souza')).toBe('AB');
    expect(initials('  hestia  ')).toBe('H');
  });

  it('returns an empty string for blank names', () => {
    expect(initials('   ')).toBe('');
  });
});

describe('statusTone', () => {
  it('maps positive statuses to green', () => {
    for (const status of ['ACTIVE', 'CONFIRMED', 'PICKED_UP', 'DONE', 'PUBLISHED', 'OCCUPIED']) {
      expect(statusTone(status)).toBe('green');
    }
  });

  it('maps in-flight statuses to amber and terminal ones to neutral', () => {
    for (const status of ['PENDING', 'WAITING', 'OPEN', 'IN_PROGRESS']) {
      expect(statusTone(status)).toBe('amber');
    }
    for (const status of ['INACTIVE', 'CANCELLED', 'CLOSED']) {
      expect(statusTone(status)).toBe('neutral');
    }
    expect(statusTone('SOMETHING_ELSE')).toBe('blue');
  });
});

describe('auditActionLabel', () => {
  it('humanizes known entity and verb pairs', () => {
    expect(auditActionLabel('resident.created')).toBe('morador · criou');
    expect(auditActionLabel('auth.password_reset')).toBe('sessão · redefiniu a senha');
  });

  it('falls back to the raw parts for unknown codes', () => {
    expect(auditActionLabel('widget.exploded')).toBe('widget · exploded');
    expect(auditActionLabel('lonely')).toBe('lonely · ');
  });
});

describe('formatCpf', () => {
  it('masks eleven digits', () => {
    expect(formatCpf('12345678901')).toBe('123.456.789-01');
  });

  it('returns the original value when it is not eleven digits', () => {
    expect(formatCpf('123')).toBe('123');
    expect(formatCpf(null)).toBe('—');
  });
});

describe('truncate', () => {
  it('leaves short values untouched', () => {
    expect(truncate('short', 10)).toBe('short');
  });

  it('cuts long values and appends an ellipsis', () => {
    expect(truncate('a very long sentence', 6)).toBe('a very…');
  });
});
