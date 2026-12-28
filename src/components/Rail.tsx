"use client";

import { animate } from "animejs";
import { useEffect, useRef } from "react";
import type { Basket, StoreTotal } from "@/lib/basket";
import { rands } from "@/lib/format";
import { reducedMotion, swing } from "@/lib/motion";
import { STORES, type StoreId } from "@/lib/types";
import { Price } from "./Price";
import { useReorder } from "./ui";

/** Four shelf tickets on a rail. The cheapest store's ticket swings in and turns yellow. */
export function Rail({ basket, stores, settled, selected, onSelect }: {
  basket: Basket;
  /** In display order: fixed while prices load, by rank once they are in. */
  stores: StoreTotal[];
  settled: boolean;
  selected: StoreId | null;
  onSelect: (store: StoreId) => void;
}) {
  const winner = settled ? basket.winner : null;
  const root = useReorder(`${stores.map((s) => s.store).join()}-${winner?.store}`);

  return (
    <div className="relative pt-2">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-4 rounded-full bg-rail" />
      <ul ref={root as React.RefObject<HTMLUListElement>} aria-label="Total at each store" className={`relative grid grid-cols-6 gap-2 px-2 sm:gap-3 sm:px-4 ${winner ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        {stores.map((s) => {
          const won = s.store === winner?.store;
          return (
            <li key={s.store} data-place={s.store} className={won ? "col-span-6 sm:col-span-2" : `${winner ? "col-span-2" : "col-span-3"} sm:col-span-1`}>
              <Ticket total={s} won={won} gap={winner && s.ranked ? s.total - winner.total : null} settled={settled} selected={selected === s.store} onSelect={() => onSelect(s.store)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Ticket({ total, won, gap, settled, selected, onSelect }: {
  total: StoreTotal;
  won: boolean;
  gap: number | null;
  settled: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const card = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!won || !card.current) return;
    const a = reducedMotion()
      ? animate(card.current, { opacity: [0.4, 1], duration: 250 })
      : animate(card.current, { rotateX: [-70, 0], ease: swing });
    return () => void a.complete();
  }, [won]);

  const foot = won ? "Cheapest" : gap === 0 ? "Same total" : gap !== null ? `+${rands(gap)}` : settled ? "Not ranked" : "";
  return (
    <div className="perspective-midrange">
      <button
        ref={card} type="button" onClick={onSelect} disabled={!settled} aria-pressed={selected}
        className={`press relative flex w-full origin-top flex-col items-start overflow-hidden rounded-ticket pt-4 text-left shadow-ticket ${won ? "min-h-44 bg-ticket px-4 pb-3 text-on-ticket sm:min-h-48 sm:px-5" : "min-h-32 bg-panel px-2 pb-2.5 min-[360px]:px-3 enabled:hover:bg-sunk sm:min-h-48 sm:px-4 sm:pb-3"} ${selected ? "ring-3 ring-ink ring-offset-2 ring-offset-page" : ""}`}
      >
        <span translate="no" className={`leading-tight font-bold ${won ? "text-2xl" : "text-[0.8125rem] min-[360px]:text-sm sm:text-lg"}`}>{STORES[total.store].name}</span>
        <Price value={total.total} className={`mt-auto ${won ? "text-[6.5rem]" : "text-4xl sm:text-6xl"} ${settled && !won && !total.ranked ? "text-ink-soft" : ""}`} />
        <span className={`figures mt-1 min-h-5 whitespace-nowrap ${won ? "font-bold" : "text-xs text-ink-soft min-[360px]:text-sm"}`}>{foot}</span>
      </button>
    </div>
  );
}
