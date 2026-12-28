import { describe, expect, it } from "vitest";
import { buildBasket, type PricedItem } from "@/lib/basket";
import type { Offer, StoreId } from "@/lib/types";
import { STORE_IDS } from "@/lib/types";

const NOW = new Date("2026-12-28T12:00:00Z");
const TODAY = "2026-12-28";
const OLD = "2025-11-22";

let n = 0;
function item(prices: Partial<Record<StoreId, number | [number, string]>>, extra: Partial<PricedItem> = {}): PricedItem {
  const id = `i${n++}`;
  const offers = Object.fromEntries(
    STORE_IDS.map((store) => {
      const v = prices[store];
      if (v === undefined) return [store, []];
      const [price, seen] = Array.isArray(v) ? v : [v, TODAY];
      return [store, [{ id: `${id}-${store}`, store, name: id, price, origin: "pricey", seen, sourceName: "" } satisfies Offer]];
    }),
  ) as unknown as Record<StoreId, Offer[]>;
  return { id, key: id, name: id, size: null, qty: 1, result: { key: id, name: id, size: null, offers, failed: [] }, ...extra };
}

describe("buildBasket", () => {
  it("totals by quantity and names the cheapest store", () => {
    const b = buildBasket([item({ checkers: 10, pnp: 12 }, { qty: 3 }), item({ checkers: 20, pnp: 15 })], NOW);
    expect(b.winner).toMatchObject({ store: "checkers", total: 50 });
    expect(b.runnerUp).toMatchObject({ store: "pnp", total: 51 });
    expect(b.lead).toBe(1);
  });

  it("does not let a store win by missing a price", () => {
    const b = buildBasket([item({ checkers: 10, pnp: 10 }), item({ checkers: 11, pnp: 10 }), item({ pnp: 100, woolworths: 120 }), item({ checkers: 10, pnp: 10 })], NOW);
    expect(b.stores.find((s) => s.store === "checkers")).toMatchObject({ total: 141, estimated: 110, estimates: 1, ranked: true });
    expect(b.winner?.store).toBe("pnp");
  });

  it("does not rank a store on old prices, however low", () => {
    const b = buildBasket([item({ spar: [1, OLD], checkers: 10, pnp: 12 })], NOW);
    expect(b.stores.find((s) => s.store === "spar")).toMatchObject({ total: 1, dated: 1, ranked: false });
    expect(b.winner?.store).toBe("checkers");
    expect(b.lines[0].cheapest).toEqual(["checkers"]);
  });

  it("names no winner when only one store has enough prices", () => {
    const b = buildBasket([item({ pnp: 10 }), item({ pnp: 5 })], NOW);
    expect(b.winner).toBeNull();
    expect(b.lines[0].cheapest).toEqual([]);
  });

  it("leaves out items nobody has a price for", () => {
    const b = buildBasket([item({}), item({ checkers: 5, pnp: 6 })], NOW);
    expect(b.unpriced).toHaveLength(1);
    expect(b.winner?.total).toBe(5);
  });

  it("puts a price you entered ahead of everything", () => {
    const b = buildBasket([item({ checkers: 10, pnp: 12 }, { own: { spar: { price: 8, seen: TODAY } } })], NOW);
    expect(b.winner).toMatchObject({ store: "spar", total: 8 });
  });

  it("splits the trip and sends ties to a store already on it", () => {
    const b = buildBasket([item({ checkers: 7, pnp: 7, woolworths: 7 }), item({ checkers: 9, pnp: 8 }), item({ checkers: 9, pnp: 5 }, { qty: 2 })], NOW);
    expect(b.split?.total).toBe(25);
    expect(b.split?.stops.map((s) => [s.store, s.lines.length])).toEqual([["pnp", 3]]);
    expect(b.split!.stops.reduce((sum, s) => sum + s.total, 0)).toBe(25);
  });

  it("estimates where a store only has another size, and never counts that pack unasked", () => {
    const tray = { ...item({ checkers: 80 }), id: "eggs" };
    tray.result.offers.checkers[0].otherSize = "30 pack";
    tray.result.offers.pnp = [{ ...tray.result.offers.checkers[0], id: "p", store: "pnp", price: 65, otherSize: undefined }];
    const [line] = buildBasket([tray], NOW).lines;
    expect(line.quotes.checkers).toMatchObject({ kind: "estimate", price: 65, other: { price: 80 } });
    const picked = buildBasket([{ ...tray, picked: { checkers: tray.result.offers.checkers[0].id } }], NOW).lines[0];
    expect(picked.quotes.checkers).toMatchObject({ kind: "price", offer: { price: 80 } });
    expect(picked.cheapest).toEqual([]);
  });

  it("handles an empty list", () => expect(buildBasket([], NOW)).toMatchObject({ winner: null, split: null, lines: [] }));
});
