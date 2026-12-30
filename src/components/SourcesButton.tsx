"use client";

import { Info, Newspaper } from "@phosphor-icons/react";
import { useState } from "react";
import { RECENT_DAYS } from "@/lib/basket";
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
                Pick n Pay’s and Woolworths’ prices are read once a week from their own sites, <a className={link} href="https://www.pnp.co.za" target="_blank" rel="noopener noreferrer">pnp.co.za</a> and <a className={link} href="https://www.woolworths.co.za/browse/food" target="_blank" rel="noopener noreferrer">woolworths.co.za</a>. These are the prices for shoppers who give no address. Some areas pay a little more or less.
              </p>
              <p className="mt-2">
                The rest come from <a className={link} href="https://www.pricey.co.za" target="_blank" rel="noopener noreferrer">Pricey</a>, a South African price comparison site. Your branch may charge something else.
              </p>
            </section>
            <section>
              <h3 className="font-semibold">This Week’s Specials</h3>
              <p>
                Choose your region under your list, and GoShop reads the specials off the <a className={link} href="https://www.spar.co.za/region-and-national-specials" target="_blank" rel="noopener noreferrer">leaflets on SPAR’s site</a>. In KwaZulu-Natal it also reads the Checkers and Pick n Pay leaflets on <a className={link} href="https://my-catalogue.co.za" target="_blank" rel="noopener noreferrer">My Catalogue</a>. Woolworths has no weekly leaflet.
              </p>
              <p className="mt-2">
                Leaflets are pictures, so a price can be misread. Tap <Newspaper size={16} aria-hidden="true" className="inline align-[-0.15em]" /><span className="sr-only">the leaflet icon</span> beside a price to see it in the leaflet. Many specials need the store’s card.
              </p>
            </section>
            <section>
              <h3 className="font-semibold">SPAR</h3>
              <p>Only its specials can be read, so anything else is an estimate. Each SPAR sets its own prices, so tap one to enter what yours charges.</p>
            </section>
            <section>
              <h3 className="font-semibold">How a Store Wins</h3>
              <p>
                A store needs a price from the last {RECENT_DAYS} days for most of your list. Older prices still show, but they can’t win. Where a store has no price for the size on your list, its total uses a price from the middle of what the others charge, marked “est.”
              </p>
              <p className="mt-2">
                Prices are never divided. Two of an item cost twice the price, or one pack of double the size if that is less. A deal like “3 for R50” counts once your list has all 3, also when different items share the same special.
              </p>
            </section>
            <p className="text-sm text-ink-soft">GoShop is independent and is not run by any of these stores.</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
