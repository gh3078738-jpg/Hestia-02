import type { Role } from '@/types';

import { TOUR_CLIPS, type TourClip, type TourGroup } from './tour-clips';

const KEY = 'hestia.last-role';

export function groupOf(role: Role | string): TourGroup | null {
  if (role === 'RESIDENT') return 'morador';
  if (role === 'PORTER') return 'portaria';
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return 'admin';
  return null;
}

export function rememberRole(role: Role | string) {
  const group = groupOf(role);
  if (!group) return;
  try {
    localStorage.setItem(KEY, group);
  } catch {
    // storage can be blocked; the tour then falls back to showing everything
  }
}

export function lastGroup(): TourGroup | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'morador' || value === 'portaria' || value === 'admin' ? value : null;
  } catch {
    return null;
  }
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/**
 * The clips to play: the ones of the profile that signed in last; with no history, every
 * profile's clips, in random order.
 */
export function tourClips(group: TourGroup | null, random: () => number = Math.random): TourClip[] {
  if (group) return TOUR_CLIPS.filter((clip) => clip.group === group);
  return shuffle(TOUR_CLIPS, random);
}

export const clipVideo = (clip: TourClip) => `/login/m/${clip.id}.mp4`;
export const clipPoster = (clip: TourClip) => `/login/m/${clip.id}.jpg`;
