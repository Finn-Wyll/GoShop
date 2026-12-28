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
    expect(b.stores.find((s) => s.store === "checkers")).toMatchObject({ total: 151, estimated: 120, estimates: 1, ranked: true });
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
    expect(line.quotes.checkers).toMatchObject({ kind: "estimate", cost: 65, other: { price: 80 } });
    const picked = buildBasket([{ ...tray, picked: { checkers: tray.result.offers.checkers[0].id } }], NOW).lines[0];
    expect(picked.quotes.checkers).toMatchObject({ kind: "price", offer: { price: 80 } });
    expect(picked.cheapest).toEqual([]);
  });

  describe("real prices only", () => {
    const offer = (id: string, store: StoreId, price: number, extra: Partial<Offer> = {}): Offer => ({ id, store, name: id, price, origin: "leaflet", seen: TODAY, sourceName: "", ...extra });
    const line = (name: string, qty: number, offers: Partial<Record<StoreId, Offer[]>>): PricedItem => ({
      id: name, key: name, name, size: null, qty, result: { key: name, name, size: null, failed: [], offers: { checkers: [], pnp: [], woolworths: [], spar: [], ...offers } },
    });
    const at = (items: PricedItem[], store: StoreId = "spar") => buildBasket(items, NOW).stores.find((s) => s.store === store)!;
    const two = offer("2 for 30", "spar", 30, { buy: 2 });
    const three = offer("3 for 50", "spar", 50, { buy: 3 });
    const one = offer("one", "spar", 20);

    it("doubles the price, or takes the double pack when that costs less", () => {
      const big = (price: number) => ({ spar: [one, offer("big", "spar", price, { otherSize: "2 L", double: true })] });
      expect(at([line("milk", 2, big(45))]).total).toBe(40);
      expect(at([line("milk", 2, big(35))]).total).toBe(35);
      expect(at([line("milk", 3, big(35))]).total).toBe(55);
      expect(at([line("milk", 1, big(5))]).total).toBe(20);
    });

    it("charges a deal whole, with extras at the normal price", () => {
      const cost = (qty: number) => at([line("pasta", qty, { spar: [one, three] })]).total;
      expect([1, 2, 3, 4, 6, 7].map(cost)).toEqual([20, 40, 50, 70, 100, 120]);
      expect(buildBasket([line("pasta", 2, { spar: [three], pnp: [offer("p", "pnp", 18)] })], NOW).lines[0].quotes.spar).toMatchObject({ kind: "estimate", cost: 36 });
    });

    it("fills a deal from different items in the same special", () => {
      const s = at([line("macaroni", 1, { spar: [one, two] }), line("spaghetti", 1, { spar: [one, two] })]);
      expect(s.total).toBe(30);
      expect(s.quotes.macaroni).toMatchObject({ cost: 30, shared: { paidHere: true, with: ["spaghetti"] } });
      expect(s.quotes.spaghetti).toMatchObject({ cost: 0, shared: { paidHere: false } });
      const other = { ...two, id: "another 2 for 30" };
      expect(at([line("macaroni", 1, { spar: [one, two] }), line("jelly", 1, { spar: [one, other] })]).total).toBe(40);
    });

    it("prices items that are only sold in a deal together", () => {
      const b = buildBasket([line("gel", 1, { spar: [two] }), line("herbal", 1, { spar: [two] })], NOW);
      expect(b.unpriced).toEqual([]);
      expect(b.stores.map((s) => s.total)).toEqual([30, 30, 30, 30]);
      expect(b.split).toMatchObject({ total: 30, stops: [{ store: "spar" }] });
    });

    it("points out a deal the list is close to, and stops once it is reached", () => {
      const nudges = (qty: number, offers = [one, three]) => at([line("pasta", qty, { spar: offers })]).nudges.map((n) => [n.add, n.qty, n.saves]);
      expect(nudges(1)).toEqual([]);
      expect(nudges(2)).toEqual([[1, 3, 0]]);
      expect(nudges(3)).toEqual([]);
      expect(nudges(2, [offer("dear", "spar", 28), three])).toEqual([[1, 3, 6]]);
      expect(nudges(1, [offer("cheap", "spar", 12), two])).toEqual([]);
      expect(buildBasket([line("gel", 1, { spar: [two] })], NOW).stores.flatMap((s) => s.nudges)).toMatchObject([{ line: "gel", add: 1 }]);
    });

    it("only ever pays prices that a store asks", () => {
      const asked = [one, two, three, offer("big", "spar", 33, { otherSize: "2 L", double: true })];
      for (let qty = 1; qty <= 12; qty++) {
        const q = at([line("x", qty, { spar: asked })]).quotes.x;
        if (q.kind !== "price") throw new Error("no price");
        expect(q.parts.every((p) => asked.includes(p.offer) && Number.isInteger(p.count))).toBe(true);
        expect(q.cost).toBe(q.parts.reduce((n, p) => n + p.offer.price * p.count, 0));
        expect(q.parts.reduce((n, p) => n + p.count * (p.offer.buy ?? (p.offer.double ? 2 : 1)), 0)).toBe(qty);
      }
    });
  });

  it("handles an empty list", () => expect(buildBasket([], NOW)).toMatchObject({ winner: null, split: null, lines: [] }));
});
