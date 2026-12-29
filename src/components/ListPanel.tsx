"use client";

import { isRecent, planFor } from "@/lib/basket";
import { plural, rands } from "@/lib/format";
import { describe, itemKey } from "@/lib/parse";
import { actions, type Lookup, type ShopState } from "@/lib/store";
import { NO_SIZE, STORE_IDS } from "@/lib/types";
import { ItemIcon } from "./ItemIcon";
import { ItemSearch } from "./ItemSearch";
import { SpecialsPicker } from "./SpecialsPicker";
import { Stepper } from "./Stepper";
import { Appear } from "./ui";

export function ListPanel({ shop }: { shop: ShopState }) {
  return (
    <section aria-labelledby="list-title" className="min-w-0 rounded-panel bg-panel p-4 shadow-panel sm:p-5 lg:overflow-y-auto lg:overscroll-contain">
      <h1 id="list-title" className="display text-4xl sm:text-5xl">What’s on Your List?</h1>

      <ItemSearch items={shop.items} />

      {shop.items.length > 0 && (
        <>
          <div className="mt-6 flex items-center justify-between">
            <h2 id="your-list" className="display text-2xl">Your List, {plural(shop.items.length, "Item")}</h2>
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
      <Stepper item={item} name={name} />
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
    const other = STORE_IDS.flatMap((s) => lookup.result.offers[s]).find((o) => o.otherSize && o.otherSize !== NO_SIZE && !o.buy);
    const label = lookup.result.size ?? "";
    return prices.length ? [label, `from ${rands(Math.min(...prices))}${qty > 1 ? ` for ${qty}` : ""}`].filter(Boolean).join(", ") : deal ? `Only ${deal.buy} for ${rands(deal.price)}` : other ? `Only ${other.otherSize} found, ${rands(other.price)}` : STORE_IDS.some((s) => lookup.result.offers[s].length) ? `No exact match for ${label || "this"}` : "No prices found";
  }
  return waiting ? "Waiting…" : (size ?? "Any size");
}
