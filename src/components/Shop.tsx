"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildBasket, type PricedItem } from "@/lib/basket";
import { plural, rands } from "@/lib/format";
import { reducedMotion } from "@/lib/motion";
import { itemKey } from "@/lib/parse";
import { actions, useShop } from "@/lib/store";
import { STORES } from "@/lib/types";
import { ListPanel } from "./ListPanel";
import { Results, type View } from "./Results";
import { Appear, button } from "./ui";

export function Shop() {
  const shop = useShop();
  const params = useSearchParams();
  const view: View = params.get("view") === "item" ? "item" : "store";
  const heading = useRef<HTMLHeadingElement>(null);
  const [resultsInView, setResultsInView] = useState(false);

  const { basket, pending } = useMemo(() => {
    const priced: PricedItem[] = [];
    let waiting = 0;
    for (const { id, text, qty } of shop.items) {
      const key = itemKey(text);
      const lookup = shop.lookups[key];
      if (lookup?.status === "done") {
        const { name, size } = lookup.result;
        priced.push({ id, key, name, size, qty, result: lookup.result, picked: shop.picked[key], own: shop.own[key] });
      } else if (lookup?.status !== "error") waiting++;
    }
    return { basket: buildBasket(priced, new Date()), pending: shop.comparing ? waiting : 0 };
  }, [shop]);

  const changeView = (next: View) => {
    const url = new URL(window.location.href);
    if (next === "item") url.searchParams.set("view", next);
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  };

  const showResults = () => {
    heading.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    heading.current?.focus({ preventScroll: true });
  };
  const compare = () => {
    actions.compare();
    if (window.matchMedia("(max-width: 1023px)").matches) showResults();
  };

  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!results.current) return;
    const seen = new IntersectionObserver(([e]) => setResultsInView(e.isIntersecting), { rootMargin: "0px 0px -45% 0px" });
    seen.observe(results.current);
    return () => seen.disconnect();
  }, []);

  useEffect(() => void actions.followLeaflets(), []);

  const count = shop.items.length;
  const winner = pending ? null : basket.winner;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]">
        <ListPanel shop={shop} />
        {count > 0 && !shop.comparing && (
          <div className="bar fixed inset-x-0 bottom-0 z-10 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:bg-transparent lg:p-0 lg:backdrop-filter-none">
            <button type="button" onClick={compare} className={`${button.primary} min-h-14 w-full text-lg`}>
              Compare {plural(count, "Item")}
              <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </button>
          </div>
        )}
        {count > 0 && shop.comparing && !resultsInView && (
          <div className="bar fixed inset-x-0 bottom-0 z-10 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <button type="button" onClick={showResults} className={`${button.primary} figures min-h-14 w-full text-lg`}>
              {pending ? "See Prices Come In" : winner ? `${STORES[winner.store].name}, ${rands(winner.total)}` : "See Results"}
              <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div ref={results} className="min-w-0 max-lg:min-h-[calc(100dvh-5rem)]">
        <Results shop={shop} basket={basket} pending={pending} view={view} onView={changeView} headingRef={heading} />
      </div>
      <Toast toast={shop.toast} />
    </div>
  );
}

function Toast({ toast }: { toast: ReturnType<typeof useShop>["toast"] }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => actions.dismissToast(toast.id), 6000);
    return () => clearTimeout(timer);
  }, [toast, held]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 grid justify-center px-4 lg:bottom-8">
      {toast && (
        <Appear key={toast.id}>
          <div
            className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full bg-ink py-1 pr-2 pl-5 text-on-ink shadow-panel"
            onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
          >
            <span className="pr-3">{toast.text}</span>
            {toast.undo && (
              <button
                type="button" onClick={() => { toast.undo!(); actions.dismissToast(toast.id); setHeld(false); }}
                className="press min-h-10 rounded-full px-4 font-bold underline underline-offset-2 focus-visible:outline-on-ink"
              >
                Undo
              </button>
            )}
          </div>
        </Appear>
      )}
    </div>
  );
}
