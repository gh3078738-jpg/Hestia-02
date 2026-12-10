import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CLIPS, LoginVideo } from './login-video';

function mockMedia(matching: string[]) {
  window.matchMedia = ((query: string) => ({
    matches: matching.includes(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

describe('LoginVideo', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('plays the clips by itself on wide screens, with no controls', () => {
    mockMedia(['(min-width: 1024px)']);
    const { container } = render(<LoginVideo />);
    expect(container.querySelector('video')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    const videos = container.querySelectorAll('video');
    // two players take turns, so the next clip is always ready
    expect(videos).toHaveLength(2);
    for (const video of videos) {
      expect(video.hasAttribute('controls')).toBe(false);
    }
    expect(CLIPS.length).toBeGreaterThan(1);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('moves on to the next clip when one ends, and loops back to the first', () => {
    mockMedia(['(min-width: 1024px)']);
    const { container } = render(<LoginVideo />);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    const [first, second] = Array.from(container.querySelectorAll('video'));
    if (!first || !second) {
      throw new Error('expected two players');
    }
    const name = (video: HTMLVideoElement) => video.getAttribute('src');
    expect(name(first)).toBe(`/login/${CLIPS[0]}.mp4`);
    expect(name(second)).toBe(`/login/${CLIPS[1]}.mp4`);
    let playing = first;
    let waiting = second;
    for (let index = 1; index <= CLIPS.length; index += 1) {
      act(() => {
        playing.dispatchEvent(new Event('ended'));
      });
      expect(waiting.style.opacity).toBe('1');
      expect(playing.style.opacity).toBe('0');
      expect(name(waiting)).toBe(`/login/${CLIPS[index % CLIPS.length]}.mp4`);
      expect(name(playing)).toBe(`/login/${CLIPS[(index + 1) % CLIPS.length]}.mp4`);
      [playing, waiting] = [waiting, playing];
    }
  });

  it('never downloads the video on small screens', () => {
    mockMedia([]);
    const { container } = render(<LoginVideo />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(container.querySelector('video')).toBeNull();
  });

  it('keeps a still frame when the person prefers reduced motion', () => {
    mockMedia(['(min-width: 1024px)', '(prefers-reduced-motion: reduce)']);
    const { container } = render(<LoginVideo />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
  });
});
