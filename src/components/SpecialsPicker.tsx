"use client";

import { CaretDown } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { dayOf, plural } from "@/lib/format";
import { actions, type ShopState } from "@/lib/store";
import { isSparRegion, SPAR_REGIONS, STORES, type StoreSpecials } from "@/lib/types";
import { button } from "./ui";

/** Specials differ by region, and at SPAR by kind of store too. */
export function SpecialsPicker({ shop: { spar, leaflets } }: { shop: ShopState }) {
  const types = leaflets && typeof leaflets === "object" ? leaflets.types : [];
  const type = leaflets && typeof leaflets === "object" ? leaflets.type : spar?.type;

  const found = leaflets && typeof leaflets === "object" && !leaflets.reading ? leaflets : null;

  return (
    <section aria-labelledby="specials-title" className="mt-6 border-t border-line pt-5">
      <h2 id="specials-title" className="font-semibold">This Week’s Specials</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Select label="Your region" value={spar?.region ?? ""} onChange={(v) => actions.setSpar(isSparRegion(v) ? v : null, type)}>
          <option value="">Off</option>
          {Object.entries(SPAR_REGIONS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </Select>
        {spar && types.length > 0 && (
          <Select label="Kind of SPAR" value={type!} onChange={(v) => actions.setSpar(spar.region, v)}>
            {types.map((t) => <option key={t}>{t}</option>)}
          </Select>
        )}
      </div>
      <div role="status" className="figures mt-2 text-sm text-ink-soft">
        <p>{message(spar, leaflets)}</p>
        {found && (
          <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
            {found.stores.map((s) => (
              <div key={s.store} className="contents">
                <dt translate="no" className="text-ink">{STORES[s.store].name}</dt>
                <dd>{result(s, found.small)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {leaflets === "error" && <button type="button" onClick={() => actions.followLeaflets()} className={`${button.quiet} mt-2`}>Try Again</button>}
    </section>
  );
}

function message(spar: ShopState["spar"], leaflets: ShopState["leaflets"]): string {
  if (!spar) return "Choose a region to use the specials in its leaflets.";
  if (leaflets === "error") return "The leaflets didn’t load.";
  if (!leaflets || leaflets === "loading") return "Looking for leaflets…";
  const { reading, done, total, stores } = leaflets;
  if (reading) return `Reading page ${Math.min(done + 1, total)} of ${total}. You can carry on, prices update when it’s done.`;
  return stores.some((s) => s.deals) ? "Specials found in this week’s leaflets:" : "No current specials found.";
}

function result({ store, reached, deals, until, failed }: StoreSpecials, small: number): string {
  if (!reached) return "Site didn’t answer";
  const missed = failed ? ` (${plural(failed, "page")} missed)` : "";
  if (deals && until) return `${deals}, until ${dayOf(until)}${missed}`;
  return store === "spar" && small ? "Pictures too small to read" : `None right now${missed}`;
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-sm">
      {label}
      <span className="relative mt-1 block">
        <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-12 w-full appearance-none truncate rounded-full border border-control bg-panel pr-10 pl-4 text-base text-ink">
          {children}
        </select>
        <CaretDown size={16} weight="bold" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" />
      </span>
    </label>
  );
}
