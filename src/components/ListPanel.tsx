"use client";

import { Minus, Plus, Trash } from "@phosphor-icons/react";
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { isRecent, planFor } from "@/lib/basket";
import { CATALOG, words } from "@/lib/catalog";
import { plural, rands } from "@/lib/format";
import { describe, itemKey } from "@/lib/parse";
import { actions, type Lookup, type ShopState } from "@/lib/store";
import { STORE_IDS } from "@/lib/types";
import { ItemIcon } from "./ItemIcon";
import { SpecialsPicker } from "./SpecialsPicker";
import { Appear, button } from "./ui";

const POPULAR = ["milk-2l", "white-bread", "eggs-30", "rice", "maize-meal", "pasta", "sunflower-oil", "toilet-paper", "baked-beans", "coffee", "cheddar", "butter"];
const SAMPLE = "milk\nbread\neggs\nrice\npasta\nsunflower oil\nbaked beans\n2x tuna\ntoilet paper";

export function ListPanel({ shop }: { shop: ShopState }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const listed = useMemo(() => new Set(shop.items.map((i) => itemKey(i.text))), [shop.items]);

  const suggestions = useMemo(() => {
    const typed = words(draft);
    const pool = typed.length
      ? CATALOG.filter((c) => {
          const text = words([c.name, ...c.aliases].join(" "));
          return typed.every((t) => text.some((w) => w.startsWith(t)));
        })
      : POPULAR.map((id) => CATALOG.find((c) => c.id === id)!);
    return pool.filter((c) => !listed.has(c.id)).slice(0, listed.size ? 4 : 6);
  }, [draft, listed]);

  const add = (text: string) => {
    if (actions.add(text)) {
      setDraft("");
      setError("");
    } else {
      setError("Type an item name, like “milk 2 L”");
    }
    field.current?.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    add(draft);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      add(draft);
    }
  };
  /** A pasted list goes straight in, one item per line. */
  const onChange = (value: string) => {
    setError("");
    if (value.includes("\n") && actions.add(value)) setDraft("");
    else setDraft(value);
  };

  return (
    <section aria-labelledby="list-title" className="min-w-0 rounded-panel bg-panel p-4 shadow-panel sm:p-5 lg:overflow-y-auto lg:overscroll-contain">
      <h1 id="list-title" className="display text-4xl sm:text-5xl">What’s on Your List?</h1>

      <form onSubmit={submit} className="mt-4">
        <label htmlFor="new-item" className="font-semibold">Add an Item</label>
        <div className="mt-1.5 flex items-center gap-1 rounded-[26px] border border-control bg-panel p-1 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
          <textarea
            ref={field} id="new-item" name="item" rows={1} value={draft} autoComplete="off" enterKeyHint="done" placeholder="2x milk, bread, rice…"
            onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} aria-invalid={!!error} aria-describedby="new-item-error"
            className="h-11 min-w-0 flex-1 resize-none bg-transparent px-4 py-2 leading-7 outline-none placeholder:text-ink-soft"
          />
          <button type="submit" className="press min-h-11 rounded-full bg-ink px-5 font-semibold text-on-ink hover:bg-ink/88">Add</button>
        </div>
        <p id="new-item-error" role="alert" className="mt-1 text-sm font-semibold text-alert">{error}</p>
      </form>

      {suggestions.length > 0 && (
        <ul aria-label="Suggested items" className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:flex-wrap">
          {suggestions.map((c) => (
            <li key={c.id} className="shrink-0">
              <button type="button" onClick={() => add(c.name)} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sunk px-3.5 hover:bg-line">
                <ItemIcon itemKey={c.id} size={18} />
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      {shop.items.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-sunk p-5">
          <p>Your list is empty. Tap an item above, or paste a whole list with one item per line.</p>
          <button type="button" onClick={() => actions.add(SAMPLE)} className={`${button.quiet} mt-4`}>Try a Sample List</button>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center justify-between">
            <h2 className="font-semibold">{plural(shop.items.length, "Item")}</h2>
            <button type="button" onClick={actions.clear} className="press min-h-11 rounded-full px-3 text-ink-soft underline underline-offset-2 hover:text-ink">Clear List</button>
          </div>
          <ul className="-mx-2">
            {shop.items.map((item) => (
              <Row key={item.id} item={item} lookup={shop.lookups[itemKey(item.text)]} waiting={shop.comparing} />
            ))}
          </ul>
        </>
      )}
      <SpecialsPicker shop={shop} />
    </section>
  );
}

function Row({ item, lookup, waiting }: { item: ShopState["items"][number]; lookup?: Lookup; waiting: boolean }) {
  const { name, size } = describe(item.text);
  const key = itemKey(item.text);
  return (
    <Appear as="li" className="relative flex items-center gap-3 overflow-hidden rounded-xl px-2 py-1.5">
      {lookup?.status === "loading" && <span aria-hidden="true" className="scan" />}
      <ItemIcon itemKey={key} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="leading-tight break-words">{name}</p>
        <p className="figures text-sm text-ink-soft">{status(lookup, waiting, size, item.qty)}</p>
      </div>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={() => (item.qty > 1 ? actions.setQty(item.id, item.qty - 1) : actions.remove(item.id, name))}
          aria-label={item.qty > 1 ? `One less ${name}` : `Remove ${name}`}
          className="press grid size-11 place-items-center rounded-full hover:bg-sunk"
        >
          {item.qty > 1 ? <Minus size={16} weight="bold" aria-hidden="true" /> : <Trash size={18} aria-hidden="true" />}
        </button>
        <span className="figures w-6 text-center font-semibold"><span className="sr-only">Quantity </span>{item.qty}</span>
        <button type="button" onClick={() => actions.setQty(item.id, item.qty + 1)} aria-label={`One more ${name}`} className="press grid size-11 place-items-center rounded-full hover:bg-sunk">
          <Plus size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </Appear>
  );
}

function status(lookup: Lookup | undefined, waiting: boolean, size: string | null, qty: number): string {
  if (lookup?.status === "loading") return "Checking prices…";
  if (lookup?.status === "error") return "Couldn’t check this one";
  if (lookup?.status === "done") {
    const plans = STORE_IDS.flatMap((s) => planFor(lookup.result.offers[s], qty) ?? []);
    // Match the comparison: an old price only counts when there is nothing newer.
    const recent = plans.filter((p) => p.parts.every(({ offer }) => isRecent(offer.seen, new Date())));
    const prices = (recent.length ? recent : plans).map((p) => p.cost);
    const deal = STORE_IDS.flatMap((s) => lookup.result.offers[s]).find((o) => o.buy && !o.otherSize);
    const label = lookup.result.size ?? "";
    return prices.length ? [label, `from ${rands(Math.min(...prices))}${qty > 1 ? ` for ${qty}` : ""}`].filter(Boolean).join(", ") : deal ? `Only ${deal.buy} for ${rands(deal.price)}` : STORE_IDS.some((s) => lookup.result.offers[s].length) ? `No exact match for ${label || "this"}` : "No prices found";
  }
  return waiting ? "Waiting…" : (size ?? "Any size");
}
