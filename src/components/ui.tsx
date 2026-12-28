"use client";

import { animate } from "animejs";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { reducedMotion, settle } from "@/lib/motion";

const PILL = "press inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold whitespace-nowrap";
export const button = {
  primary: `${PILL} bg-ink text-on-ink hover:bg-ink/88`,
  quiet: `${PILL} border border-control text-ink hover:bg-sunk`,
};

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const index = options.findIndex((o) => o.value === value);

  return (
    <div role="radiogroup" aria-label={label} className="relative grid rounded-full bg-panel p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-ink transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] motion-reduce:transition-none"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <label key={o.value} className={`press relative flex min-h-10 cursor-pointer items-center justify-center rounded-full px-1.5 text-center font-semibold whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${options.length > 3 ? "sm:px-3" : "px-4 sm:px-5"} ${o.value === value ? "text-on-ink" : "text-ink hover:bg-sunk"}`}>
          <input type="radio" name={label} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** Slides children to their new places when `order` changes. */
export function useReorder(order: string) {
  const root = useRef<HTMLElement>(null);
  const places = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const els = [...(root.current?.querySelectorAll<HTMLElement>("[data-place]") ?? [])];
    const moves = els.flatMap((el) => {
      const id = el.dataset.place!;
      const now = { x: el.offsetLeft, y: el.offsetTop };
      const was = places.current.get(id);
      places.current.set(id, now);
      if (!was || reducedMotion() || (was.x === now.x && was.y === now.y)) return [];
      return [animate(el, { translateX: [was.x - now.x, 0], translateY: [was.y - now.y, 0], ease: settle })];
    });
    return () => moves.forEach((m) => m.complete());
  }, [order]);

  return root;
}

/** Fades and lifts its content in once, when it first appears. */
export function Appear({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "li" }) {
  const ref = useRef<HTMLDivElement & HTMLLIElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const calm = reducedMotion();
    const a = animate(ref.current, { opacity: [0, 1], ...(!calm && { translateY: [10, 0] }), duration: 260, ease: "outCubic" });
    return () => void a.complete();
  }, []);
  return <Tag ref={ref} className={className}>{children}</Tag>;
}
