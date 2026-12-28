"use client";

import { ArrowSquareOut } from "@phosphor-icons/react";
import { useRef, useState, type FormEvent } from "react";
import type { Basket, Line } from "@/lib/basket";
import { dayOf, fullDate, rands } from "@/lib/format";
import { actions, type ShopState } from "@/lib/store";
import { NO_SIZE, STORE_IDS, STORES, type StoreId } from "@/lib/types";
import { LeafletButton } from "./LeafletButton";
import { Sheet } from "./Sheet";
import { button, Segmented } from "./ui";

const SHORT: Record<StoreId, string> = { checkers: "Checkers", pnp: "PnP", woolworths: "Woolies", spar: "SPAR" };

export function ItemSheet({ line, basket, shop, store: initial, onClose }: { line: Line; basket: Basket; shop: ShopState; store: StoreId; onClose: () => void }) {
  const [store, setStore] = useState(initial);
  const lookup = shop.lookups[line.key];
  const offers = lookup?.status === "done" ? lookup.result.offers[store] : [];
  const own = shop.own[line.key]?.[store];
  const quote = basket.stores.find((s) => s.store === store)?.quotes[line.id] ?? line.quotes[store];
  const current = quote.kind === "price" ? quote.offer.id : null;

  return (
    <Sheet title={line.size ? `${line.name}, ${line.size}` : line.name} onClose={onClose}>
      <Segmented label="Store" value={store} onChange={setStore} options={STORE_IDS.map((s) => ({ value: s, label: SHORT[s] }))} />

      {offers.length > 0 ? (
        <fieldset className="mt-5">
          <legend className="mb-2 font-semibold">Products That Match at {STORES[store].name}</legend>
          <div className="grid gap-2">
            {offers.map((o) => {
              const on = o.id === current;
              const short = (o.buy ?? 1) - line.qty;
              return (
                <div key={o.id} className={`rounded-2xl border-2 ${on ? "border-ink" : "border-transparent bg-sunk"}`}>
                  <label className="flex items-start has-enabled:cursor-pointer gap-3 rounded-2xl p-3 has-focus-visible:outline-3 has-focus-visible:outline-ink">
                    <input type="radio" name="offer" className="mt-1 size-5 shrink-0 accent-ink" checked={on} disabled={!on && short > 0} onChange={() => actions.pick(line.key, store, o.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug break-words">{o.name}</span>
                      {o.buy && <span className="block text-sm font-semibold">Price for {o.buy} together{!on && short > 0 && `. Add ${short} more to use it`}</span>}
                      {o.otherSize && <span className="block text-sm text-ink-soft">{o.double ? `${o.otherSize}, twice ${line.size}. One is used instead of two when it costs less.` : `${o.otherSize === NO_SIZE ? "The shop gives no size" : `${o.otherSize}, not ${line.size}`}. Choose it to count it at this price.`}</span>}
                      {o.perKg && <span className="block text-sm text-ink-soft">{rands(o.perKg)} per kg, weighed at the till</span>}
                      {o.was && <span className="block text-sm font-semibold">On special, usually {rands(o.was)}</span>}
                      {o.until && <span className="block text-sm font-semibold">Special until {dayOf(o.until)}</span>}
                      {o.note && <span className="block text-sm text-ink-soft">{o.note}</span>}
                    </span>
                    <strong className="display figures pt-0.5 text-2xl">{rands(o.price)}</strong>
                  </label>
                  <div className="flex items-center gap-1 pr-3 pb-3 pl-11 text-sm text-ink-soft">
                    <p>
                      {o.leaflet ? o.sourceName : (
                        <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-ink">
                          {o.sourceName}
                          <ArrowSquareOut size={14} aria-hidden="true" />
                          <span className="sr-only">(opens in a new tab)</span>
                        </a>
                      )}
                      , checked {fullDate(o.seen)}
                    </p>
                    <LeafletButton offer={o} className="-my-3 size-11 shrink-0 text-ink hover:bg-line" />
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : (
        !own && (
          <p className="mt-5 rounded-2xl bg-sunk p-4">
            No {STORES[store].name} price found. Enter one below if you know it.
            {quote.kind === "estimate" && ` Totals use ${rands(quote.cost)}, from the middle of what the other stores charge.`}
          </p>
        )
      )}

      <OwnPrice key={`${store}-${own?.price ?? ""}`} itemKey={line.key} store={store} saved={own} />
    </Sheet>
  );
}

function OwnPrice({ itemKey, store, saved }: { itemKey: string; store: StoreId; saved?: { price: number; seen: string } }) {
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const price = Number((input.current?.value ?? "").replace(/^\s*r/i, "").replace(/\s/g, "").replace(",", "."));
    if (!(price > 0 && price < 10_000)) {
      setError("Enter an amount in rand, like 24.99");
      input.current?.focus();
      return;
    }
    actions.setOwn(itemKey, store, Math.round(price * 100) / 100);
    actions.toast(`Saved your ${STORES[store].name} price`);
  };

  return (
    <form onSubmit={save} noValidate className="mt-6 border-t border-line pt-5">
      <label htmlFor="own-price" className="font-semibold">Price You Saw at {STORES[store].name}</label>
      <p id="own-help" className="text-sm text-ink-soft">
        {saved ? `Using your price of ${rands(saved.price)} from ${fullDate(saved.seen)}.` : "Your price is used instead of the one above, and stays on this device."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          ref={input} id="own-price" name="own-price" type="text" inputMode="decimal" autoComplete="off" placeholder="24.99…"
          defaultValue={saved?.price.toFixed(2)} aria-invalid={!!error} aria-describedby={error ? "own-error" : "own-help"} onChange={() => setError("")}
          className="min-h-12 w-32 min-w-0 flex-1 rounded-full border border-control bg-panel px-5 placeholder:text-ink-soft"
        />
        <button type="submit" className={button.primary}>Save Price</button>
        {saved && <button type="button" onClick={() => actions.clearOwn(itemKey, store)} className={button.quiet}>Remove</button>}
      </div>
      <p id="own-error" role="alert" className="mt-1 text-sm font-semibold text-alert">{error}</p>
    </form>
  );
}
