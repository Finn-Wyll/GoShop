"use client";

import { Copy } from "@phosphor-icons/react";
import { animate, stagger } from "animejs";
import { useEffect, useRef, useState, type RefObject } from "react";
import { quotePrice, type Basket, type Line, type Quote, type Split } from "@/lib/basket";
import { dayOf, monthOf, plural, rands } from "@/lib/format";
import { reducedMotion, settle } from "@/lib/motion";
import { actions, needsRetry, type ShopState } from "@/lib/store";
import { STORE_IDS, STORES, type StoreId } from "@/lib/types";
import { ItemIcon } from "./ItemIcon";
import { ItemSheet } from "./ItemSheet";
import { LeafletButton } from "./LeafletButton";
import { Price } from "./Price";
import { Rail } from "./Rail";
import { button, Segmented } from "./ui";

export type View = "store" | "item";
type Open = (lineId: string, store: StoreId) => void;

const SHORT: Record<StoreId, string> = { checkers: "Checkers", pnp: "PnP", woolworths: "Woolies", spar: "SPAR" };

export function Results({ shop, basket, pending, view, onView, headingRef }: {
  shop: ShopState;
  basket: Basket;
  pending: number;
  view: View;
  onView: (view: View) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const [chosen, setChosen] = useState<StoreId | null>(null);
  const [open, setOpen] = useState<{ line: string; store: StoreId } | null>(null);
  const settled = shop.comparing && pending === 0 && basket.lines.length > 0;
  const stores = settled ? basket.stores : STORE_IDS.map((id) => basket.stores.find((s) => s.store === id)!);
  const selected = settled ? (chosen ?? stores[0].store) : null;
  const retry = shop.items.length > 0 && shop.comparing && pending === 0 && Object.values(shop.lookups).some(needsRetry);
  const openLine = [...basket.lines, ...basket.unpriced].find((l) => l.id === open?.line);
  const onOpen: Open = (line, store) => setOpen({ line, store });
  const { title, text } = verdict(shop, basket, pending);

  return (
    <section aria-labelledby="results-title" className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-1 pb-5">
        <div aria-live="polite" className="min-w-0 flex-1 basis-72">
          <h2 ref={headingRef} id="results-title" tabIndex={-1} className="display text-4xl outline-none sm:text-5xl">{title}</h2>
          <p className="mt-2 max-w-[52ch] text-pretty text-ink-soft">{text}</p>
        </div>
        {settled && <Segmented label="Compare by" value={view} onChange={onView} options={[{ value: "store", label: "One Store" }, { value: "item", label: "Per Item" }]} />}
      </div>

      {retry && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-4">
          <p className="min-w-0 flex-1 basis-60">Some current prices didn’t load, so you may be seeing older ones.</p>
          <button type="button" onClick={actions.compare} className={button.quiet}>Try Again</button>
        </div>
      )}

      {view === "item" && settled ? (
        <ItemView basket={basket} onOpen={onOpen} />
      ) : (
        <>
          <Rail basket={basket} stores={stores} settled={settled} selected={selected} onSelect={setChosen} />
          {settled && selected && <Slip store={selected} basket={basket} onOpen={onOpen} />}
        </>
      )}

      {basket.unpriced.length > 0 && pending === 0 && (
        <div className="mt-5 rounded-panel bg-panel p-4 sm:p-5">
          <h3 className="font-semibold">No Prices Found</h3>
          <p className="text-ink-soft">These are left out of every total. Add a price you know, choose another size, or try a simpler name.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {basket.unpriced.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => onOpen(l.id, "checkers")} className={`${button.quiet} max-w-full`}><span className="truncate">{l.name}</span></button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open && openLine && <ItemSheet line={openLine} shop={shop} store={open.store} onClose={() => setOpen(null)} />}
    </section>
  );
}

function verdict(shop: ShopState, basket: Basket, pending: number): { title: string; text: string } {
  if (!shop.comparing || !shop.items.length) {
    return { title: "Four Stores, One List", text: "Add your items and compare. The cheapest store’s ticket turns yellow." };
  }
  const total = shop.items.length;
  if (pending) return { title: "Checking Prices…", text: `${total - pending} of ${plural(total, "item")} done` };
  const { winner, runnerUp, lead } = basket;
  if (!basket.lines.length) return { title: "No Prices Found", text: "Try simpler names, like “rice” or “toilet paper”." };
  if (!winner || !runnerUp) {
    return { title: "Too Few Prices to Pick a Winner", text: "At least two stores need current prices for most of your list. Tap an item to add prices you’ve seen." };
  }
  const [a, b] = [STORES[winner.store].name, STORES[runnerUp.store].name];
  const guess = winner.estimates ? ` Its total includes ${rands(winner.estimated)} of estimates for ${plural(winner.estimates, "item")}.` : "";
  if (lead === 0) return { title: `${a} and ${b} Cost the Same`, text: `Both come to ${rands(winner.total)}.${guess}` };
  return { title: `${a} Is Cheapest`, text: `You’d pay ${rands(lead)} less than at ${b}, the next cheapest.${guess}` };
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    actions.toast("List copied");
  } catch {
    actions.toast("Your browser blocked copying");
  }
}

const label = (l: Line) => [l.name, l.size].filter(Boolean).join(", ");

function origin(q: Quote): string {
  if (q.kind === "none") return "No price";
  if (q.kind === "estimate") return q.other ? `Estimate. Only found a ${q.other.otherSize}, ${rands(q.other.price)}` : "No price found, so this is an estimate";
  if (q.offer.origin === "yours") return "Your price";
  const weighed = q.offer.perKg ? `, ${rands(q.offer.perKg)} per kg` : "";
  const special = q.offer.until ? `. Special until ${dayOf(q.offer.until)}` : q.offer.was ? `. On special, usually ${rands(q.offer.was)}` : "";
  // Leaflets spell out what a special leaves out, which the item's own sheet has room for.
  return `${q.offer.name.replace(/\s*\([^)]*\)?/g, "")}${weighed}${special}`;
}

function Slip({ store, basket, onOpen }: { store: StoreId; basket: Basket; onOpen: Open }) {
  const total = basket.stores.find((s) => s.store === store)!;
  const name = STORES[store].name;
  const known = total.recent + total.dated;
  const text = `${name}, about ${rands(total.total)}\n${basket.lines.map((l) => `${l.qty} x ${label(l)}`).join("\n")}`;

  return (
    <section aria-labelledby="slip-title" className="slip mt-6 bg-panel px-4 pt-5 pb-9 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 id="slip-title" className="display text-3xl">Your List at {name}</h3>
          <p className="mt-1 text-sm text-ink-soft">
            {total.ranked
              ? `${total.recent} of ${plural(basket.lines.length, "current price")}`
              : `Not ranked: ${total.recent} current, ${total.dated} older, ${total.estimates} estimated`}
          </p>
        </div>
        <button type="button" onClick={() => copy(text)} className={button.quiet}><Copy size={18} aria-hidden="true" />Copy List</button>
      </div>
      <ul className="-mx-2 mt-4">
        {basket.lines.map((l) => {
          const q = l.quotes[store];
          const soft = q.kind !== "price" || !q.recent;
          const leaflet = q.kind === "price" && q.offer.leaflet ? q.offer : null;
          return (
            <li key={l.id} className="relative">
              <button type="button" onClick={() => onOpen(l.id, store)} className={`press flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-sunk ${leaflet ? "min-h-18" : ""}`}>
                <span className="figures w-7 shrink-0 text-ink-soft">{l.qty} ×</span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-tight break-words">{label(l)}</span>
                  <span className="block text-sm leading-snug break-words text-ink-soft">{origin(q)}</span>
                </span>
                <span className={`display figures pt-0.5 text-2xl ${soft ? "text-ink-soft" : ""}`}>
                  {rands(quotePrice(q) * l.qty)}
                  {q.kind === "estimate" && <span className="font-sans text-sm font-normal"> est.</span>}
                </span>
              </button>
              {leaflet && <LeafletButton offer={leaflet} className="absolute right-0 bottom-0.5 h-8 w-11 text-ink-soft hover:text-ink" />}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-end justify-between border-t-2 border-dashed border-line pt-4 font-semibold">
        {known === basket.lines.length ? "Total" : "Estimated Total"}
        <Price value={total.total} className="text-5xl" />
      </p>
    </section>
  );
}

function ItemView({ basket, onOpen }: { basket: Basket; onOpen: Open }) {
  const list = useRef<HTMLUListElement>(null);

  // Runs the eye down the winners once, when the view opens.
  useEffect(() => {
    const best = list.current?.querySelectorAll<HTMLElement>("[data-best]");
    if (!best?.length || reducedMotion()) return;
    const a = animate(best, { scale: [0.86, 1], delay: stagger(45), ease: settle });
    return () => void a.complete();
  }, []);

  return (
    <>
      {basket.split && <SplitCard split={basket.split} basket={basket} />}
      <section aria-labelledby="items-title" className="mt-6 rounded-panel bg-panel p-4 sm:p-6">
        <h3 id="items-title" className="display text-3xl">Cheapest for Each Item</h3>
        <p className="mt-1 text-sm text-ink-soft">Prices for one of each. Tap a price to change the product or enter your own.</p>
        <ul ref={list} className="mt-4 grid gap-5 lg:gap-2">
          {basket.lines.map((l) => (
            <li key={l.id} className="grid items-center gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:gap-4">
              <p className="flex min-w-0 items-center gap-3">
                <ItemIcon itemKey={l.key} className="shrink-0" />
                <span className="min-w-0 leading-tight break-words">{label(l)}{l.qty > 1 && <span className="figures text-ink-soft"> × {l.qty}</span>}</span>
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {STORE_IDS.map((s) => <Cell key={s} line={l} store={s} onOpen={onOpen} />)}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Cell({ line, store, onOpen }: { line: Line; store: StoreId; onOpen: Open }) {
  const q = line.quotes[store];
  const best = line.cheapest.includes(store);
  const foot = q.kind === "estimate" ? (q.other ? "Other size" : "No price") : q.kind === "price" && q.offer.otherSize ? q.offer.otherSize : q.kind === "price" && !q.recent ? monthOf(q.offer.seen) : best ? "Cheapest" : "";
  return (
    <div data-best={best || undefined} className="relative grid min-w-0">
    <button
      type="button" onClick={() => onOpen(line.id, store)}
      className={`press flex min-h-18 min-w-0 flex-col items-start rounded-ticket px-2 py-1.5 text-left sm:px-3 ${best ? "bg-ticket text-on-ticket hover:brightness-95" : "bg-sunk hover:bg-line"}`}
    >
      <span translate="no" className="w-full truncate text-xs font-semibold sm:text-sm">{SHORT[store]}</span>
      <span className={`display figures text-xl sm:text-2xl ${q.kind === "price" && q.recent ? "" : "text-ink-soft"}`}>{q.kind === "price" ? rands(q.offer.price) : "?"}</span>
      <span className={`mt-auto text-xs ${best ? "font-bold" : "text-ink-soft"}`}>{foot}</span>
    </button>
      {q.kind === "price" && <LeafletButton offer={q.offer} className={`absolute top-0 right-0 h-7 w-8 ${best ? "text-on-ticket" : "text-ink-soft hover:text-ink"}`} />}
    </div>
  );
}

function SplitCard({ split, basket }: { split: Split; basket: Basket }) {
  const saving = basket.winner ? basket.winner.total - split.total : 0;
  const text = split.stops.map((s) => `${STORES[s.store].name}, about ${rands(s.total)}\n${s.lines.map((l) => `${l.qty} x ${label(l)}`).join("\n")}`).join("\n\n");
  return (
    <section aria-labelledby="split-title" className="rounded-panel bg-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id="split-title" className="font-semibold">{split.stops.length > 1 ? `Shopping at ${split.stops.length} Stores` : `Everything at ${STORES[split.stops[0].store].name}`}</h3>
          <Price value={split.total} className="mt-1 text-6xl" />
          {basket.winner && saving > 0.005 && <p className="mt-1">{rands(saving)} less than buying it all at {STORES[basket.winner.store].name}</p>}
        </div>
        <button type="button" onClick={() => copy(text)} className={button.quiet}><Copy size={18} aria-hidden="true" />Copy Lists</button>
      </div>
      <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {split.stops.map((s) => (
          <li key={s.store} className="min-w-0">
            <p className="figures flex justify-between gap-3 font-semibold"><span>{STORES[s.store].name}</span><span>{rands(s.total)}</span></p>
            <p className="text-ink-soft">{s.lines.map((l) => (l.qty > 1 ? `${l.qty} × ${l.name}` : l.name)).join(", ")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
