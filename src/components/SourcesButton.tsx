"use client";

import { Info } from "@phosphor-icons/react";
import { useState } from "react";
import { RECENT_DAYS } from "@/lib/basket";
import { SURVEYS } from "@/lib/catalog";
import { fullDate } from "@/lib/format";
import { Sheet } from "./Sheet";

const link = "underline underline-offset-2 hover:text-ink-soft";

export function SourcesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="press inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold hover:bg-panel">
        <Info size={20} aria-hidden="true" />
        About the Prices
      </button>
      {open && (
        <Sheet title="Where Prices Come From" onClose={() => setOpen(false)}>
          <div className="grid gap-5 pt-1">
            <section>
              <h3 className="font-semibold">Checkers, Pick n Pay and Woolworths</h3>
              <p>
                Current prices come from <a className={link} href="https://www.pricey.co.za" target="_blank" rel="noopener noreferrer">Pricey</a>, a South African price comparison site. Your branch may charge something else.
              </p>
            </section>
            <section>
              <h3 className="font-semibold">SPAR</h3>
              <p>Each SPAR sets its own prices and few are online. You will mostly see prices from published surveys, with their date. Tap one to enter the price at your SPAR.</p>
            </section>
            <section>
              <h3 className="font-semibold">How a Store Wins</h3>
              <p>
                A store needs a price from the last {RECENT_DAYS} days for most of your list. Older prices still show, but they can’t win. Where a store has no price, its total uses the middle of what the others charge, marked “est.”
              </p>
            </section>
            <section>
              <h3 className="font-semibold">Published Surveys</h3>
              <ul>
                {Object.values(SURVEYS).map((s) => (
                  <li key={s.url}>
                    <a className={link} href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>, {fullDate(s.seen)}
                  </li>
                ))}
              </ul>
            </section>
            <p className="text-sm text-ink-soft">GoShop is independent and is not run by any of these stores.</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
