import { type ReactNode, useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

/**
 * The login side panel plays short animated clips of how Héstia works (made with
 * scripts/login-animations). They are plain videos, so the page carries no animation
 * code: the clips cover the whole panel, start by themselves, follow one another in a
 * loop, and are only downloaded on screens wide enough to show the panel.
 */

export const CLIPS = [
  'encomendas',
  'reservas',
  'visitantes',
  'avisos',
  'manutencao',
  'cadastros',
] as const;

// Size of every clip and of the empty band on its top edge, where the brand is placed.
const VIDEO_W = 1040;
const VIDEO_H = 1115;
const BAND_H = 96;
const WINDOW_LEFT = 44;

const WIDE = '(min-width: 1024px)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

type SaveDataConnection = { connection?: { saveData?: boolean } };

function canPlay() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  const saveData = (navigator as SaveDataConnection).connection?.saveData === true;
  const decodes =
    document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') !== '';
  return (
    decodes &&
    window.matchMedia(WIDE).matches &&
    !window.matchMedia(REDUCED_MOTION).matches &&
    !saveData
  );
}

function start(video: HTMLVideoElement) {
  const result = video.play() as Promise<void> | undefined;
  result?.catch(() => {});
}

const clipUrl = (index: number) => `/login/${CLIPS[index % CLIPS.length]}.mp4`;

interface Layout {
  contain: boolean;
  bandTop: number;
  bandHeight: number;
  brandLeft: number;
}

function layoutFor(width: number, height: number): Layout {
  const contain = width / height > 1.08;
  const scale = contain
    ? Math.min(width / VIDEO_W, height / VIDEO_H)
    : Math.max(width / VIDEO_W, height / VIDEO_H);
  const top = (height - VIDEO_H * scale) / 2;
  const left = (width - VIDEO_W * scale) / 2;
  const bandTop = Math.max(0, top);
  return {
    contain,
    bandTop,
    bandHeight: Math.max(56, top + BAND_H * scale - bandTop),
    brandLeft: Math.max(24, left + WINDOW_LEFT * scale),
  };
}

/** `brand` sits in the empty band at the top of the clips. */
export function LoginVideo({ brand, className }: { brand?: ReactNode; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([null, null]);
  const [play, setPlay] = useState(false);
  const [layout, setLayout] = useState<Layout>({
    contain: false,
    bandTop: 0,
    bandHeight: 80,
    brandLeft: 48,
  });

  // Start downloading only once the sign-in form is ready, so it never competes with it.
  useEffect(() => {
    if (!canPlay()) {
      return;
    }
    const timer = window.setTimeout(() => setPlay(true), 400);
    return () => window.clearTimeout(timer);
  }, []);

  // Two videos take turns: while one plays, the other already holds the next clip.
  useEffect(() => {
    const [first, second] = videos.current;
    if (!play || !first || !second) {
      return;
    }
    const slots = [first, second];
    let current = 0;
    let index = 0;
    first.src = clipUrl(0);
    second.src = clipUrl(1);
    second.load();
    first.style.opacity = '1';
    start(first);

    const handlers = slots.map((video, slot) => {
      const onEnded = () => {
        if (slot !== current) {
          return;
        }
        const next = 1 - slot;
        index = (index + 1) % CLIPS.length;
        const incoming = slots[next];
        if (!incoming) {
          return;
        }
        incoming.style.opacity = '1';
        start(incoming);
        video.style.opacity = '0';
        video.src = clipUrl(index + 1);
        video.load();
        current = next;
      };
      video.addEventListener('ended', onEnded);
      return onEnded;
    });
    return () => {
      slots.forEach((video, slot) => {
        const handler = handlers[slot];
        if (handler) {
          video.removeEventListener('ended', handler);
        }
        video.pause();
      });
    };
  }, [play]);

  // Cover the whole panel; on very wide, short panels show the full frame instead of cropping it.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') {
      return;
    }
    const update = () => {
      if (box.clientWidth > 0 && box.clientHeight > 0) {
        setLayout(layoutFor(box.clientWidth, box.clientHeight));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const fit = cn(
    'absolute inset-0 size-full object-center',
    layout.contain ? 'object-contain' : 'object-cover',
  );

  return (
    <div ref={boxRef} className={cn('absolute inset-0 bg-moss-800', className)}>
      <div aria-hidden="true">
        <img src="/login/poster.jpg" alt="" className={fit} decoding="async" />
        {play
          ? [0, 1].map((slot) => (
              <video
                key={slot}
                ref={(node) => {
                  videos.current[slot] = node;
                }}
                className={cn(fit, 'opacity-0')}
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                tabIndex={-1}
              />
            ))
          : null}
      </div>
      {brand ? (
        <div
          className="absolute inset-x-0 flex items-center"
          style={{
            top: layout.bandTop,
            height: layout.bandHeight,
            paddingLeft: layout.brandLeft,
          }}
        >
          {brand}
        </div>
      ) : null}
    </div>
  );
}
