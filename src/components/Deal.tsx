"use client";

import { Tag } from "@phosphor-icons/react";
import { animate } from "animejs";
import { useEffect, useRef } from "react";
import type { Nudge, Quote } from "@/lib/basket";
import { rands } from "@/lib/format";
import { reducedMotion, settle } from "@/lib/motion";
import { actions } from "@/lib/store";
import { STORES, type Offer } from "@/lib/types";

/** Text that breaks between words only where the price stays whole. */
export const dealPrice = (o: Offer) => `${o.buy}\u00a0for\u00a0${rands(o.price)}`;

/** "2 for R30.00 with Spaghetti", or null when the price is no deal. */
export function dealText(q: Quote): string | null {
  if (q.kind !== "price" || !q.offer.buy) return null;
  if (q.shared && !q.shared.paidHere) return `In the ${dealPrice(q.offer)} with ${q.shared.with[0]}`;
  const times = q.parts.find((p) => p.offer === q.offer)?.count ?? 1;
  return `${dealPrice(q.offer)}${times > 1 ? `, ${times} times` : ""}${q.shared ? ` with ${q.shared.with.join(" and ")}` : ""}`;
}

/** Marks a line priced by a deal. It settles in when a change to the list has just reached the deal. */
export function DealLine({ text }: { text: string | null }) {
  const tag = useRef<HTMLSpanElement>(null);
  const before = useRef(text);
  useEffect(() => {
    const reached = text && !before.current;
    before.current = text;
    if (!reached || !tag.current) return;
    const a = animate(tag.current, { opacity: [0, 1], ...(!reducedMotion() && { scale: [0.88, 1] }), ease: settle });
    return () => void a.complete();
  }, [text]);

  if (!text) return null;
  return (
    <span ref={tag} className="flex origin-left items-start gap-1.5 text-sm leading-snug font-semibold">
      <Tag size={16} weight="fill" aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0 break-words">{text}</span>
    </span>
  );
}

/** Says how few more reach a deal, and adds them. */
export function DealHint({ nudge, name, showStore = false, className = "" }: { nudge: Nudge; name: string; showStore?: boolean; className?: string }) {
  const root = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const a = animate(root.current!, { opacity: [0, 1], ...(!reducedMotion() && { translateY: [-6, 0] }), ease: settle });
    return () => void a.complete();
  }, []);

  const label = `Add ${nudge.add} More: ${dealPrice(nudge.offer)}${showStore ? ` at ${STORES[nudge.store].name}` : ""}${nudge.saves ? `, ${rands(nudge.saves)} Less` : ""}`;
  const add = () => {
    // This button goes once the deal is reached, so hand focus to the line it belongs to.
    root.current?.closest("li")?.querySelector("button")?.focus({ preventScroll: true });
    actions.setQty(nudge.line, nudge.qty);
    actions.toast(`${name}: now ${nudge.qty}`, () => actions.setQty(nudge.line, nudge.qty - nudge.add));
  };
  return (
    <button
      ref={root} type="button" onClick={add} aria-label={`${label}, ${name}`}
      className={`press inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-control px-4 py-1.5 text-left text-sm leading-tight font-semibold hover:bg-sunk ${className}`}
    >
      <Tag size={16} aria-hidden="true" className="shrink-0" />
      <span className="figures min-w-0">{label}</span>
    </button>
  );
}
