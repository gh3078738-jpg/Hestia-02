import { describe, expect, it } from 'vitest';

import { cn, emptyToNull, splitList } from './utils';

describe('cn', () => {
  it('merges conditional classes', () => {
    expect(cn('px-2', false && 'hidden', undefined, 'py-1')).toBe('px-2 py-1');
  });

  it('lets later Tailwind utilities win', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });
});

describe('emptyToNull', () => {
  it('trims and converts blank strings to null', () => {
    expect(emptyToNull('   ')).toBeNull();
    expect(emptyToNull('')).toBeNull();
  });

  it('returns trimmed values otherwise', () => {
    expect(emptyToNull('  42 ')).toBe('42');
  });
});

describe('splitList', () => {
  it('splits, trims and drops empty entries', () => {
    expect(splitList(' a, b ,, c ')).toEqual(['a', 'b', 'c']);
  });

  it('returns an empty array for blank input', () => {
    expect(splitList('  ')).toEqual([]);
  });
});
