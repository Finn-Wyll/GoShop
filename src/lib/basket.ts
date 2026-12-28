import type { Offer, PriceResult, StoreId } from "./types";
import { STORE_IDS } from "./types";

/** Older than this and a price still shows, but it cannot win. */
export const RECENT_DAYS = 120;
/** A store needs recent prices for this share of the list to be ranked. */
export const RANK_COVERAGE = 0.6;

export interface Part {
  offer: Offer;
  /** How many times you pay the offer's price. */
  count: number;
}

/** What to take off the shelf for one line of the list, and what that costs. */
interface Plan {
  parts: Part[];
  cost: number;
  /** A different size the shopper picked, so not comparable with other stores. */
  apart?: boolean;
}

export type Quote =
  | (Plan & {
      kind: "price";
      /** The offer to show: the deal, if there is one. */
      offer: Offer;
      recent: boolean;
      /** A deal this line reaches only together with other lines. The first of them carries its whole price. */
      shared?: { offer: Offer; with: string[]; paidHere: boolean };
    })
  /** `other` is what the store does have, in a size that cannot be compared. `within` names the line whose estimate covers this one. */
  | { kind: "estimate"; cost: number; other?: Offer; within?: string }
  | { kind: "none"; cost: 0 };

/** A deal the list is close to: adding `add` to the line reaches it. */
export interface Nudge {
  line: string;
  qty: number;
  store: StoreId;
  offer: Offer;
  add: number;
  /** How much less you pay than now, when the deal costs less than what you have. */
  saves: number;
}

export interface Line {
  id: string;
  key: string;
  name: string;
  size: string | null;
  qty: number;
  /** What this line costs on its own, for the whole quantity. */
  quotes: Record<StoreId, Quote>;
  /** What each store's price may be made up from. Empty when the shopper chose it. */
  choices: Record<StoreId, Offer[]>;
  /** Stores tied for the lowest recent price. Empty when fewer than two stores can be compared. */
  cheapest: StoreId[];
  bestPrice: number | null;
}

export interface StoreTotal {
  store: StoreId;
  /** By line id, with deals across the list counted. */
  quotes: Record<string, Quote>;
  nudges: Nudge[];
  total: number;
  estimated: number;
  recent: number;
  dated: number;
  estimates: number;
  ranked: boolean;
}

export interface Split {
  total: number;
  stops: { store: StoreId; lines: Line[]; quotes: Record<string, Quote>; total: number }[];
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

/** The middle price. Of two in the middle it takes the higher, because an average is a price nobody charges. */
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** How many of the item on the list one payment covers. */
const covers = (o: Offer) => o.buy ?? (o.double ? 2 : 1);

/** What may be used without asking: the best single pack, its deals, and packs of exactly double the size. */
function choicesFrom(offers: Offer[]): Offer[] {
  const single = offers.find((o) => !o.otherSize && !o.buy);
  const others = offers.filter((o) => !o.suspect && !o.loose && (o.buy ? !o.otherSize : o.double));
  return single ? [single, ...others] : others;
}

/** The cheapest way to get exactly `qty`, paying only prices the store asks. Null if it cannot be done. */
function cheapest(choices: Offer[], qty: number): Plan | null {
  const best: (Plan | null)[] = [{ parts: [], cost: 0 }];
  for (let n = 1; n <= qty; n++) {
    best[n] = null;
    for (const offer of choices) {
      const before = best[n - covers(offer)];
      if (!before) continue;
      const cost = cents(before.cost + offer.price);
      if (best[n] && cost >= best[n]!.cost) continue;
      const same = before.parts.find((p) => p.offer === offer);
      best[n] = { cost, parts: same ? before.parts.map((p) => (p === same ? { ...p, count: p.count + 1 } : p)) : [...before.parts, { offer, count: 1 }] };
    }
  }
  return best[qty];
}

export const planFor = (offers: Offer[], qty: number) => cheapest(choicesFrom(offers), qty);

/** Uses the offer the shopper picked as often as it fits. Null when the list has too few for it. */
function pickedPlan(pick: Offer, offers: Offer[], qty: number): Plan | null {
  const times = Math.floor(qty / covers(pick));
  const rest = qty - times * covers(pick);
  const single = offers.find((o) => !o.otherSize && !o.buy);
  if (times && (!rest || single)) {
    if (!pick.otherSize || pick.double) {
      const parts = [{ offer: pick, count: times }, ...(rest ? [{ offer: single!, count: rest }] : [])];
      return { parts, cost: cents(parts.reduce((sum, p) => sum + p.offer.price * p.count, 0)) };
    }
  }
  return pick.otherSize ? { parts: [{ offer: pick, count: qty }], cost: cents(pick.price * qty), apart: true } : null;
}

const quoteOf = (plan: Plan, now: Date): Quote => ({
  kind: "price",
  ...plan,
  offer: (plan.parts.find((p) => p.offer.buy) ?? plan.parts[0]).offer,
  recent: plan.parts.every((p) => isRecent(p.offer.seen, now)),
});

function toLine(item: PricedItem, now: Date): Line {
  const choices = {} as Line["choices"];
  const known = STORE_IDS.flatMap((store) => {
    const offers = item.result.offers[store];
    const own = item.own?.[store];
    const pick = offers.find((o) => o.id === item.picked?.[store]);
    const chosen = own
      ? pickedPlan({ id: `own-${store}`, store, name: item.name, price: own.price, origin: "yours", seen: own.seen, sourceName: "Price you entered" }, [], item.qty)
      : pick && pickedPlan(pick, offers, item.qty);
    choices[store] = chosen ? [] : choicesFrom(offers);
    const plan = chosen ?? cheapest(choices[store], item.qty);
    const quote = plan && quoteOf(plan, now);
    return quote?.kind === "price" ? [{ store, quote }] : [];
  });
  // A different pack someone picked is paid for in full, but says nothing about who is cheapest.
  const fair = known.filter((k) => !k.quote.apart);
  const recent = fair.filter((k) => k.quote.recent);
  // Fill gaps with a price from the middle of what other stores charge, so a
  // store cannot win by not having one.
  const basis = recent.length ? recent : fair;
  const fill = basis.length ? middle(basis.map((k) => k.quote.cost)) : null;

  const quotes = Object.fromEntries(
    STORE_IDS.map((store): [StoreId, Quote] => {
      const hit = known.find((k) => k.store === store);
      if (hit) return [store, hit.quote];
      return [store, fill === null ? { kind: "none", cost: 0 } : { kind: "estimate", cost: fill, other: item.result.offers[store].find((o) => o.otherSize) }];
    }),
  ) as Record<StoreId, Quote>;

  const bestPrice = recent.length ? Math.min(...recent.map((k) => k.quote.cost)) : null;
  return {
    id: item.id, key: item.key, name: item.name, size: item.size, qty: item.qty, quotes, choices, bestPrice,
    cheapest: recent.length > 1 ? recent.filter((k) => k.quote.cost === bestPrice).map((k) => k.store) : [],
  };
}

/** The lines at a store that one deal covers, going by the leaflet printing them under one price. */
function dealsAt(store: StoreId, lines: Line[]) {
  const deals = new Map<string, { offer: Offer; lines: Line[] }>();
  for (const line of lines) {
    for (const offer of line.choices[store]) {
      if (offer.buy) deals.set(offer.id, { offer, lines: [...(deals.get(offer.id)?.lines ?? []), line] });
    }
  }
  return [...deals.values()];
}

/** What each line costs at a store when different lines may fill a deal together. */
function priceAt(store: StoreId, lines: Line[], now: Date): Record<string, Quote> {
  const quotes = Object.fromEntries(lines.map((l) => [l.id, l.quotes[store]]));
  for (const deal of dealsAt(store, lines)) {
    const free = deal.lines.filter((l) => !(quotes[l.id] as { shared?: unknown }).shared);
    if (free.length < 2) continue;
    // Every number of units the lines could put into the deal, with the cheapest way to buy the rest.
    // Fewer unknown prices beats a lower cost, since those are guesses.
    type Way = { unknown: number; cost: number; take: number[] };
    const better = (a: Way, b?: Way) => !b || a.unknown < b.unknown || (a.unknown === b.unknown && a.cost < b.cost - 0.001);
    let ways: Way[] = [{ unknown: 0, cost: 0, take: [] }];
    for (const line of free) {
      const next: Way[] = [];
      const own = quotes[line.id];
      const rests = Array.from({ length: line.qty + 1 }, (_, take) => (take ? cheapest(line.choices[store], line.qty - take) : own));
      ways.forEach((way, units) => {
        for (let take = 0; take <= line.qty; take++) {
          const rest = rests[take];
          if (!rest) continue;
          const option = { unknown: way.unknown + (take || own.kind === "price" ? 0 : 1), cost: way.cost + rest.cost, take: [...way.take, take] };
          if (better(option, next[units + take])) next[units + take] = option;
        }
      });
      ways = next;
    }
    const need = deal.offer.buy!;
    let best = ways[0];
    ways.forEach((way, units) => {
      if (!units || units % need) return;
      const paid = { ...way, cost: way.cost + (units / need) * deal.offer.price };
      if (better(paid, best)) best = paid;
    });
    const inIt = free.filter((_, i) => best.take[i] > 0);
    if (inIt.length < 2) continue;
    const times = best.take.reduce((a, b) => a + b, 0) / need;
    inIt.forEach((line, i) => {
      const rest = cheapest(line.choices[store], line.qty - best.take[free.indexOf(line)])!;
      const paidHere = i === 0;
      const parts = paidHere ? [{ offer: deal.offer, count: times }, ...rest.parts] : rest.parts;
      quotes[line.id] = {
        kind: "price", offer: deal.offer, parts, cost: cents(rest.cost + (paidHere ? times * deal.offer.price : 0)),
        recent: [deal.offer, ...rest.parts.map((p) => p.offer)].every((o) => isRecent(o.seen, now)),
        shared: { offer: deal.offer, with: inIt.filter((l) => l !== line).map((l) => l.name), paidHere },
      };
    });
  }
  return quotes;
}

const sum = (quotes: Record<string, Quote>) => cents(Object.values(quotes).reduce((total, q) => total + q.cost, 0));
const timesUsed = (offer: Offer, quotes: Record<string, Quote>) =>
  Object.values(quotes).reduce((n, q) => n + (q.kind === "price" ? (q.parts.find((p) => p.offer.id === offer.id)?.count ?? 0) : 0), 0);

/** Deals at least half reached, that would really be used once the rest is added. At most one per line. */
function nudgesAt(store: StoreId, lines: Line[], items: PricedItem[], now: Date): Nudge[] {
  const nudges = dealsAt(store, lines).flatMap(({ offer, lines: mine }): Nudge[] => {
    const need = offer.buy!;
    const have = mine.reduce((n, l) => n + l.qty, 0) % need;
    if (!have || have * 2 < need) return [];
    const add = need - have;
    const last = mine[mine.length - 1];
    const before = priceAt(store, mine, now);
    const more = { ...items.find((i) => i.id === last.id)!, qty: last.qty + add };
    const after = priceAt(store, mine.map((l) => (l === last ? toLine(more, now) : l)), now);
    if (timesUsed(offer, after) <= timesUsed(offer, before)) return [];
    const sure = Object.values(before).every((q) => q.kind === "price");
    return [{ line: last.id, qty: more.qty, store, offer, add, saves: sure ? Math.max(0, cents(sum(before) - sum(after))) : 0 }];
  });
  nudges.sort((a, b) => a.add - b.add || a.offer.price - b.offer.price);
  return nudges.filter((n, i) => nudges.findIndex((o) => o.line === n.line) === i);
}

function storeTotal(store: StoreId, lines: Line[], quotes: Record<string, Quote>, nudges: Nudge[]): StoreTotal {
  const t: StoreTotal = { store, quotes, nudges, total: sum(quotes), estimated: 0, recent: 0, dated: 0, estimates: 0, ranked: false };
  for (const q of Object.values(quotes)) {
    if (q.kind === "estimate") {
      t.estimated += q.cost;
      t.estimates++;
    } else if (q.kind === "price") t[q.recent ? "recent" : "dated"]++;
  }
  t.estimated = cents(t.estimated);
  t.ranked = lines.length > 0 && t.recent / lines.length >= RANK_COVERAGE;
  return t;
}

/** Each item at its cheapest store. Ties go to a store already on the route. */
function splitTrip(lines: Line[], stores: StoreTotal[], now: Date): Split {
  const ranking = stores.map((s) => s.store);
  const options = lines.map((line) => {
    const priced = ranking.flatMap((store) => {
      const q = line.quotes[store];
      return q.kind === "price" && (line.bestPrice === null || (q.recent && !q.apart)) ? [{ store, price: q.cost }] : [];
    });
    const best = Math.min(...priced.map((p) => p.price));
    return { line, best, at: priced.filter((p) => p.price === best).map((p) => p.store) };
  });

  const at = new Map<string, StoreId>();
  const route = new Set<StoreId>();
  // Place items with one clear winner first, so ties can join an existing stop.
  for (const o of [...options].sort((a, b) => a.at.length - b.at.length)) {
    const store = o.at.find((s) => route.has(s)) ?? o.at[0];
    at.set(o.line.id, store);
    route.add(store);
  }

  const stops = [...route]
    .map((store) => {
      const mine = lines.filter((l) => at.get(l.id) === store);
      const quotes = priceAt(store, mine, now);
      return { store, lines: mine, quotes, total: sum(quotes) };
    })
    .sort((a, b) => b.lines.length - a.lines.length);
  const total = cents(stops.reduce((n, s) => n + s.total, 0));
  // A deal across the list can make one store cheaper than the best of each.
  const whole = stores.find((s) => s.ranked && !s.estimates && !s.dated && s.total <= total);
  return whole ? { total: whole.total, stops: [{ store: whole.store, lines, quotes: whole.quotes, total: whole.total }] } : { total, stops };
}

export function buildBasket(items: PricedItem[], now: Date): Basket {
  const all = items.map((i) => toLine(i, now));
  // Some lines have a price only as part of a deal with another line.
  for (const store of STORE_IDS) {
    const together = priceAt(store, all, now);
    for (const line of all.filter((l) => STORE_IDS.every((s) => l.quotes[s].kind === "none"))) {
      const quote = together[line.id];
      if (quote.kind === "price") line.quotes = Object.fromEntries(STORE_IDS.map((s) => [s, s === store ? quote : { kind: "estimate", cost: quote.cost, within: quote.shared && !quote.shared.paidHere ? quote.shared.with[0] : undefined }])) as Line["quotes"];
    }
  }
  const lines = all.filter((l) => STORE_IDS.some((s) => l.quotes[s].kind === "price"));
  const stores = STORE_IDS.map((s) => storeTotal(s, lines, priceAt(s, lines, now), nudgesAt(s, all, items, now))).sort(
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
    split: lines.length ? splitTrip(lines, stores, now) : null,
  };
}
