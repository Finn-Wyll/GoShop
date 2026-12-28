"use client";

import { animate } from "animejs";
import { useEffect, useRef, useState } from "react";
import { rands, ticketParts } from "@/lib/format";
import { reducedMotion } from "@/lib/motion";

/** A price set like a shelf ticket. Counts from the number on screen to the new one. */
export function Price({ value, className = "" }: { value: number; className?: string }) {
  const whole = useRef<HTMLSpanElement>(null);
  const cents = useRef<HTMLSpanElement>(null);
  const shown = useRef({ value });
  const [first] = useState(() => ticketParts(value));

  useEffect(() => {
    const paint = () => {
      const [w, c] = ticketParts(shown.current.value);
      if (whole.current) whole.current.textContent = w;
      if (cents.current) cents.current.textContent = c;
    };
    if (shown.current.value === value || reducedMotion()) {
      shown.current.value = value;
      paint();
      return;
    }
    const count = animate(shown.current, { value, duration: 500, ease: "outExpo", onUpdate: paint, onComplete: paint });
    return () => void count.pause();
  }, [value]);

  return (
    <span className={`display inline-flex items-start whitespace-nowrap ${className}`}>
      <span className="sr-only">{rands(value)}</span>
      <span aria-hidden="true" className="mt-[0.08em] text-[0.5em] tracking-normal">R</span>
      <span aria-hidden="true" ref={whole}>{first[0]}</span>
      <span aria-hidden="true" ref={cents} className="ml-[0.08em] mt-[0.08em] text-[0.5em]">{first[1]}</span>
    </span>
  );
}
