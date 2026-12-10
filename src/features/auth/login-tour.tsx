import * as Dialog from '@radix-ui/react-dialog';
import { Play, X } from 'lucide-react';
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';

import { clipPoster, clipVideo, lastGroup, tourClips } from './tour';

/**
 * Phone-sized tour of the system, shown on small screens only. The clips follow the
 * profile that signed in last (everyone's, shuffled, on a first visit). Nothing is
 * downloaded until the person taps play; with reduced motion the clips become stills.
 */

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const HOLD_MS = 220;

function prefersStills() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  const saveData =
    (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return window.matchMedia(REDUCED_MOTION).matches || saveData;
}

export function LoginTour() {
  const clips = useMemo(() => tourClips(lastGroup()), []);
  const [open, setOpen] = useState(false);
  const first = clips[0];
  if (!first) return null;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="group relative flex w-full items-center gap-4 rounded-2xl border border-moss-600/60 bg-moss-700/60 p-3 text-left transition-colors hover:bg-moss-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
        >
          <span className="relative h-[92px] w-[61px] shrink-0 overflow-hidden rounded-xl border border-moss-200/30 bg-moss-800">
            <img
              src={clipPoster(first)}
              alt=""
              width={61}
              height={92}
              loading="lazy"
              className="size-full object-cover object-top"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-moss-800/40">
              <span className="flex size-8 items-center justify-center rounded-full bg-paper text-moss-800">
                <Play className="size-4 translate-x-px fill-current" aria-hidden />
              </span>
            </span>
          </span>
          <span className="min-w-0">
            <span className="block font-serif text-lg leading-tight font-semibold">
              Ver como funciona
            </span>
            <span className="mt-1 block text-sm leading-snug text-moss-200">
              {clips.length > 4
                ? 'Uma volta rápida pelo Héstia, em vídeos curtos.'
                : `${clips.length} vídeos curtos, feitos para o seu perfil.`}
            </span>
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade fixed inset-0 z-50 bg-black" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-ink text-paper outline-none"
        >
          <Dialog.Title className="sr-only">Como o Héstia funciona</Dialog.Title>
          <TourPlayer clips={clips} onClose={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TourPlayer({
  clips,
  onClose,
}: {
  clips: ReturnType<typeof tourClips>;
  onClose: () => void;
}) {
  const stills = useMemo(prefersStills, []);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const hold = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const clip = clips[index];

  const next = () => (index + 1 < clips.length ? setIndex(index + 1) : onClose());
  const back = () => setIndex(Math.max(0, index - 1));

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (paused) element.pause();
    else element.play()?.catch?.(() => {});
  }, [paused]);

  useEffect(() => () => window.clearTimeout(hold.current), []);

  if (!clip) return null;

  const down = () => {
    held.current = false;
    hold.current = window.setTimeout(() => {
      held.current = true;
      setPaused(true);
    }, HOLD_MS);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    window.clearTimeout(hold.current);
    if (held.current) {
      setPaused(false);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width / 3) back();
    else next();
  };

  return (
    <>
      <div className="flex gap-1 px-3 pt-3" aria-hidden>
        {clips.map((item, position) => (
          <span key={item.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-paper/25">
            <span
              key={position === index ? `${item.id}-${index}` : item.id}
              className="block h-full origin-left bg-paper"
              style={
                position < index || (stills && position === index)
                  ? { width: '100%' }
                  : position === index
                    ? {
                        width: '100%',
                        animation: `tour-fill ${item.seconds}s linear forwards`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }
                    : { width: 0 }
              }
            />
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <p className="text-sm font-semibold text-paper/90">{clip.tag}</p>
        <Dialog.Close
          className="flex size-10 items-center justify-center rounded-full text-paper hover:bg-paper/10 focus-visible:outline-2 focus-visible:outline-amber"
          aria-label="Fechar"
        >
          <X className="size-5" />
        </Dialog.Close>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 select-none"
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => {
          window.clearTimeout(hold.current);
          setPaused(false);
        }}
      >
        {stills ? (
          <img
            src={clipPoster(clip)}
            alt=""
            className="max-h-full rounded-2xl object-contain"
            draggable={false}
          />
        ) : (
          <video
            key={clip.id}
            ref={video}
            src={clipVideo(clip)}
            poster={clipPoster(clip)}
            className="max-h-full rounded-2xl object-contain"
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={next}
          />
        )}
      </div>

      <div className="px-5 pt-4 pb-3">
        <p className="font-serif text-xl leading-snug font-semibold" aria-live="polite">
          {clip.title}
        </p>
        <p className="mt-1 text-sm text-paper/75">{clip.body}</p>
      </div>
      <div className="flex gap-3 px-5 pb-6">
        <button
          type="button"
          onClick={back}
          disabled={index === 0}
          className="h-11 flex-1 rounded-xl border border-paper/30 text-sm font-semibold disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          onClick={next}
          className="h-11 flex-1 rounded-xl bg-paper text-sm font-semibold text-moss-800"
        >
          {index + 1 < clips.length ? 'Próximo' : 'Concluir'}
        </button>
      </div>
    </>
  );
}
