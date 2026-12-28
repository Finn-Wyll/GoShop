"use client";

import { animate, spring, type JSAnimation } from "animejs";
import { X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { reducedMotion, settle } from "@/lib/motion";

/** Where a flick would come to rest, using scroll-style deceleration. */
const project = (velocity: number, rate = 0.995) => ((velocity / 1000) * rate) / (1 - rate);
const rubberband = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));

/**
 * A modal that rises from the bottom on phones, where it can be flicked away,
 * and sits in the middle on larger screens.
 */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pos = useRef({ y: 0 });
  const motion = useRef<JSAnimation | null>(null);
  const drag = useRef<{ from: number; at: number; trail: { t: number; y: number }[] } | null>(null);

  const paint = useCallback(() => {
    const el = dialog.current;
    if (!el) return;
    const { y } = pos.current;
    el.style.transform = `translateY(${y}px)`;
    el.style.setProperty("--dim", String(Math.min(1, Math.max(0, 1 - y / el.offsetHeight))));
  }, []);

  /** Moves from wherever the sheet is now, carrying the finger's speed. */
  const glide = useCallback((to: number, velocity = 0, done?: () => void) => {
    motion.current?.pause();
    if (reducedMotion()) {
      pos.current.y = to;
      paint();
      done?.();
      return;
    }
    const distance = to - pos.current.y;
    const ease = velocity && distance ? spring({ mass: 1, stiffness: 320, damping: 32, velocity: Math.max(-30, Math.min(30, velocity / distance)) }) : settle;
    motion.current = animate(pos.current, { y: to, ease, onUpdate: paint, onComplete: () => { paint(); done?.(); } });
  }, [paint]);

  const close = useCallback((velocity = 0) => {
    const el = dialog.current;
    if (!el?.open) return;
    glide(el.offsetHeight + 40, velocity, () => el.close());
  }, [glide]);

  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    el.showModal();
    pos.current.y = el.offsetHeight;
    paint();
    glide(0);
  }, [glide, paint]);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as Element).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    motion.current?.pause();
    drag.current = { from: e.clientY, at: pos.current.y, trail: [{ t: e.timeStamp, y: e.clientY }] };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const y = d.at + e.clientY - d.from;
    pos.current.y = y < 0 ? rubberband(y, dialog.current!.offsetHeight) : y;
    d.trail = [...d.trail.filter((p) => e.timeStamp - p.t < 90), { t: e.timeStamp, y: e.clientY }];
    paint();
  };
  const onPointerUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const first = d.trail[0];
    const last = d.trail[d.trail.length - 1];
    const velocity = last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
    if (pos.current.y + project(velocity) > dialog.current!.offsetHeight / 2) close(velocity);
    else glide(0, velocity);
  };

  return (
    <dialog
      ref={dialog}
      className="sheet rounded-t-panel bg-panel p-0 text-ink shadow-panel outline-none sm:rounded-panel"
      aria-labelledby="sheet-title"
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <header
          className="cursor-grab touch-none px-5 pt-2 pb-3 select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span aria-hidden="true" className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-line sm:invisible" />
          <div className="flex items-start justify-between gap-3">
            <h2 id="sheet-title" className="display min-w-0 pt-1.5 text-3xl break-words">{title}</h2>
            <button type="button" onClick={() => close()} aria-label="Close" className="press grid size-11 shrink-0 place-items-center rounded-full bg-sunk hover:bg-line">
              <X size={20} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
