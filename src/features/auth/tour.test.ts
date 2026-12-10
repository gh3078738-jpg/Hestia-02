import { beforeEach, describe, expect, it } from 'vitest';

import { groupOf, lastGroup, rememberRole, tourClips } from './tour';
import { TOUR_CLIPS } from './tour-clips';

describe('login tour', () => {
  beforeEach(() => localStorage.clear());

  it('maps roles to the profile whose clips they see', () => {
    expect(groupOf('RESIDENT')).toBe('morador');
    expect(groupOf('PORTER')).toBe('portaria');
    expect(groupOf('ADMIN')).toBe('admin');
    expect(groupOf('SUPER_ADMIN')).toBe('admin');
  });

  it('plays only the last profile clips once someone has signed in', () => {
    rememberRole('PORTER');
    const clips = tourClips(lastGroup());
    expect(clips.length).toBeGreaterThan(0);
    expect(clips.every((clip) => clip.group === 'portaria')).toBe(true);
  });

  it('plays every profile, shuffled, on a first visit', () => {
    expect(lastGroup()).toBeNull();
    const clips = tourClips(null, () => 0.3);
    expect(clips).toHaveLength(TOUR_CLIPS.length);
    expect(new Set(clips.map((c) => c.group)).size).toBe(3);
    expect(clips.map((c) => c.id)).not.toEqual(TOUR_CLIPS.map((c) => c.id));
  });

  it('ignores a broken stored value', () => {
    localStorage.setItem('hestia.last-role', 'banana');
    expect(lastGroup()).toBeNull();
  });
});
