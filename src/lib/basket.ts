import type { Offer, PriceResult, StoreId } from "./types";
import { STORE_IDS } from "./types";

/** Older than this and a price still shows, but it cannot win. */
export const RECENT_DAYS = 120;
/** A store needs recent prices for this share of the list to be ranked. */
export const RANK_COVERAGE = 0.6;

export type Quote =
  | { kind: "price"; offer: Offer; recent: boolean }
  /** `other` is what the store does have, in a size that cannot be compared. */
  | { kind: "estimate"; price: number; other?: Offer }
  | { kind: "none" };

export interface Line {
  id: string;
  key: string;
  name: string;
  size: string | null;
  qty: number;
  quotes: Record<StoreId, Quote>;
  /** Stores tied for the lowest recent price. Empty when fewer than two stores can be compared. */
  cheapest: StoreId[];
  bestPrice: number | null;
}

export interface StoreTotal {
  store: StoreId;
  total: number;
  estimated: number;
  recent: number;
  dated: number;
  estimates: number;
  ranked: boolean;
}

export interface Split {
  total: number;
  stops: { store: StoreId; lines: Line[]; total: number }[];
}

export interface Basket {
  lines: Line[];
  /** Lines no store has a price for. Left out of every total. */
  unpriced: Line[];
  stores: StoreTotal[];
  winner: StoreTotal | null;
  /** How far ahead the winner is of the next ranked store. */
  lead: number;
  runnerUp: StoreTotal | null;
  split: Split | null;
}

export interface PricedItem {
  id: string;
  key: string;
  name: string;
  size: string | null;
  qty: number;
  result: PriceResult;
  /** Offer ids picked by hand, and prices typed in by the shopper. */
  picked?: Partial<Record<StoreId, string>>;
  own?: Partial<Record<StoreId, { price: number; seen: string }>>;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export const isRecent = (seen: string, now: Date) =>
  now.getTime() - new Date(seen).getTime() <= RECENT_DAYS * 86_400_000;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** The first offer in the size wanted that this quantity qualifies for. A "buy 2" price is no use to someone buying one. */
export const defaultOffer = (offers: Offer[], qty: number) => offers.find((o) => !o.otherSize && (o.buy ?? 1) <= qty);

function currentOffer(item: PricedItem, store: StoreId): Offer | undefined {
  const own = item.own?.[store];
  if (own) {
    return {
      id: `own-${store}`, store, name: item.name, price: own.price,
      origin: "yours", seen: own.seen, sourceName: "Price you entered",
    };
  }
  const offers = item.result.offers[store];
  return offers.find((o) => o.id === item.picked?.[store]) ?? defaultOffer(offers, item.qty);
}

function toLine(item: PricedItem, now: Date): Line {
  const known = STORE_IDS.flatMap((store) => {
    const offer = currentOffer(item, store);
    return offer ? [{ store, offer, recent: isRecent(offer.seen, now) }] : [];
  });
  // A different pack someone picked is paid for in full, but says nothing about who is cheapest.
  const recent = known.filter((k) => k.recent && !k.offer.otherSize);
  // Fill gaps with the middle of what other stores charge, so a missing price
  // neither helps nor hurts a store.
  const basis = recent.length ? recent : known.filter((k) => !k.offer.otherSize);
  const fill = basis.length ? cents(median(basis.map((k) => k.offer.price))) : null;

  const quotes = Object.fromEntries(
    STORE_IDS.map((store): [StoreId, Quote] => {
      const hit = known.find((k) => k.store === store);
      if (hit) return [store, { kind: "price", offer: hit.offer, recent: hit.recent }];
      return [store, fill === null ? { kind: "none" } : { kind: "estimate", price: fill, other: item.result.offers[store].find((o) => o.otherSize) }];
    }),
  ) as Record<StoreId, Quote>;

  const bestPrice = recent.length ? Math.min(...recent.map((k) => k.offer.price)) : null;
  return {
    id: item.id, key: item.key, name: item.name, size: item.size, qty: item.qty, quotes, bestPrice,
    cheapest: recent.length > 1 ? recent.filter((k) => k.offer.price === bestPrice).map((k) => k.store) : [],
  };
}

export const quotePrice = (q: Quote) => (q.kind === "price" ? q.offer.price : q.kind === "estimate" ? q.price : 0);

function storeTotal(store: StoreId, lines: Line[]): StoreTotal {
  const t: StoreTotal = { store, total: 0, estimated: 0, recent: 0, dated: 0, estimates: 0, ranked: false };
  for (const line of lines) {
    const q = line.quotes[store];
    const amount = quotePrice(q) * line.qty;
    t.total += amount;
    if (q.kind === "estimate") {
      t.estimated += amount;
      t.estimates++;
    } else if (q.kind === "price") t[q.recent ? "recent" : "dated"]++;
  }
  t.total = cents(t.total);
  t.estimated = cents(t.estimated);
  t.ranked = lines.length > 0 && t.recent / lines.length >= RANK_COVERAGE;
  return t;
}

/** Each item at its cheapest store. Ties go to a store already on the route. */
function splitTrip(lines: Line[], ranking: StoreId[]): Split | null {
  const options = lines.map((line) => {
    const priced = ranking.flatMap((store) => {
      const q = line.quotes[store];
      return q.kind === "price" && (line.bestPrice === null || (q.recent && !q.offer.otherSize)) ? [{ store, price: q.offer.price }] : [];
    });
    const best = Math.min(...priced.map((p) => p.price));
    return { line, best, at: priced.filter((p) => p.price === best).map((p) => p.store) };
  });

  const stores = new Map<string, StoreId>();
  const route = new Set<StoreId>();
  // Place items with one clear winner first, so ties can join an existing stop.
  for (const { line, at } of [...options].sort((a, b) => a.at.length - b.at.length)) {
    const store = at.find((s) => route.has(s)) ?? at[0];
    stores.set(line.id, store);
    route.add(store);
  }

  return {
    total: cents(options.reduce((sum, o) => sum + o.best * o.line.qty, 0)),
    stops: [...route]
      .map((store) => {
        const mine = options.filter((o) => stores.get(o.line.id) === store);
        return { store, lines: mine.map((o) => o.line), total: cents(mine.reduce((sum, o) => sum + o.best * o.line.qty, 0)) };
      })
      .sort((a, b) => b.lines.length - a.lines.length),
  };
}

export function buildBasket(items: PricedItem[], now: Date): Basket {
  const all = items.map((i) => toLine(i, now));
  const lines = all.filter((l) => STORE_IDS.some((s) => l.quotes[s].kind === "price"));
  const stores = STORE_IDS.map((s) => storeTotal(s, lines)).sort(
    (a, b) => Number(b.ranked) - Number(a.ranked) || a.total - b.total,
  );
  const ranked = stores.filter((s) => s.ranked);
  const comparable = ranked.length > 1;
  return {
    lines,
    unpriced: all.filter((l) => !lines.includes(l)),
    stores,
    winner: comparable ? ranked[0] : null,
    runnerUp: comparable ? ranked[1] : null,
    lead: comparable ? cents(ranked[1].total - ranked[0].total) : 0,
    split: lines.length ? splitTrip(lines, stores.map((s) => s.store)) : null,
  };
}
