"use client";

import { ArrowSquareOut, CornersIn, CornersOut, Newspaper } from "@phosphor-icons/react";
import { animate } from "animejs";
import { useLayoutEffect, useRef, useState } from "react";
import { dayOf } from "@/lib/format";
import { reducedMotion, settle } from "@/lib/motion";
import { STORES, type Offer } from "@/lib/types";
import { Sheet } from "./Sheet";
import { button } from "./ui";

/** A small way back to the leaflet a price was read from. Shows nothing for any other price. */
export function LeafletButton({ offer, className = "" }: { offer: Offer; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!offer.leaflet) return null;
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label={`See ${offer.name} in the ${STORES[offer.store].name} leaflet`} title="See it in the leaflet"
        className={`press grid place-items-center rounded-full ${className}`}
      >
        <Newspaper size={16} aria-hidden="true" />
      </button>
      {open && <LeafletView offer={offer} leaflet={offer.leaflet} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Leaflet pictures are about 1250 pixels wide. Much past this they only get blurrier. */
const SHARP = 1900;
const percent = (n: number) => `${n * 100}%`;

function LeafletView({ offer, leaflet: { image, at }, onClose }: { offer: Offer; leaflet: NonNullable<Offer["leaflet"]>; onClose: () => void }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [close, setClose] = useState(true);
  const view = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLSpanElement>(null);
  /** Where the item was on screen before a zoom, so the picture grows out of it. */
  const before = useRef<{ x: number; y: number; width: number } | null>(null);

  // Wide enough that the item and its price fill about half the view.
  const zoom = Math.min(4, Math.max(1.6, 0.5 / (at.x1 - at.x0)));
  const centre = { x: (at.x0 + at.x1) / 2, y: (at.y0 + at.y1) / 2 };

  const place = () => {
    const [v, p] = [view.current!.getBoundingClientRect(), page.current!.getBoundingClientRect()];
    return { x: p.left - v.left + centre.x * p.width, y: p.top - v.top + centre.y * p.width, width: p.width };
  };

  useLayoutEffect(() => {
    if (state !== "ready" || !view.current || !page.current) return;
    const el = page.current;
    view.current.scrollTo(centre.x * el.offsetWidth - view.current.clientWidth / 2, centre.y * el.offsetWidth - view.current.clientHeight / 2);
    const was = before.current;
    before.current = null;
    if (reducedMotion()) return;
    if (!was) {
      const a = animate(frame.current!, { opacity: [0, 1], scale: [1.25, 1], ease: settle });
      return () => void a.complete();
    }
    const now = place();
    el.style.transformOrigin = `${percent(centre.x)} ${centre.y * now.width}px`;
    const a = animate(el, { translateX: [was.x - now.x, 0], translateY: [was.y - now.y, 0], scale: [was.width / now.width, 1], ease: settle });
    return () => void a.complete();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the picture arrives and on each zoom, not on every render
  }, [state, close]);

  const toggle = () => {
    before.current = place();
    setClose(!close);
  };

  const store = STORES[offer.store].name;
  return (
    <Sheet title={`${store} Leaflet`} onClose={onClose} wide>
      <p className="break-words">{offer.name}</p>
      {offer.until && <p className="text-sm text-ink-soft">Special until {dayOf(offer.until)}</p>}
      <div
        ref={view} role="region" aria-label="Leaflet page" tabIndex={0} aria-busy={state === "loading"}
        className="relative mt-3 h-[min(62dvh,46rem)] overflow-auto overscroll-contain rounded-2xl bg-sunk outline-offset-2"
      >
        {state === "error" ? (
          <p role="alert" className="p-4">The picture didn’t load. Close this and try again, or open the original below.</p>
        ) : (
          <div ref={page} className="@container relative overflow-hidden" style={{ width: close ? `min(${percent(zoom)}, ${SHARP}px)` : "100%" }}>
            {state === "loading" && <span aria-hidden="true" className="scan" />}
            {/* eslint-disable-next-line @next/next/no-img-element -- the store's own picture, shown as it is */}
            <img
              src={image} referrerPolicy="no-referrer" alt={`Page of the ${store} leaflet with ${offer.name}`} width={1250} height={1700}
              onLoad={() => setState("ready")} onError={() => setState("error")}
              className={`block h-auto w-full ${state === "ready" ? "" : "opacity-0"}`}
            />
            {state === "ready" && (
              <span
                ref={frame} aria-hidden="true" className="leaflet-frame"
                style={{ left: percent(at.x0), width: percent(at.x1 - at.x0), top: `${at.y0 * 100}cqw`, height: `${(at.y1 - at.y0) * 100}cqw` }}
              />
            )}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 max-sm:*:flex-1 max-sm:*:px-3">
        {state === "ready" && (
          <button type="button" onClick={toggle} className={button.quiet}>
            {close ? <CornersOut size={18} aria-hidden="true" /> : <CornersIn size={18} aria-hidden="true" />}
            {close ? "Whole Page" : "Zoom to Item"}
          </button>
        )}
        <a href={image} target="_blank" rel="noopener noreferrer" className={button.quiet}>
          <ArrowSquareOut size={18} aria-hidden="true" />
          Open Original
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </Sheet>
  );
}
