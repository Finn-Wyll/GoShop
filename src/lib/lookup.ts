import { cacheLife } from "next/cache";
import { findCatalogItem } from "./catalog";
import { matchProducts, type Match } from "./match";
import { describe, itemKey } from "./parse";
import { formatSize } from "./size";
import { feedStores, searchFeed } from "./sources/feed";
import { leafletProducts } from "./sources/leaflet";
import { searchPricey } from "./sources/pricey";
import { shopProducts } from "./sources/shops";
import type { Offer, Origin, PriceResult, RawProduct, SparChoice, StoreId } from "./types";
import { STORE_IDS, STORES } from "./types";

/** Keeps us from asking the same question twice in half a day. Shared ("remote"), because a hosted copy forgets what it kept in memory. */
const SHELF_LIFE = { stale: 300, revalidate: 6 * 3600, expire: 12 * 3600 };

interface Fetched {
  products: RawProduct[];
  at: string;
}

async function cachedPricey(query: string): Promise<Fetched> {
  "use cache: remote";
  cacheLife(SHELF_LIFE);
  return { products: await searchPricey(query), at: new Date().toISOString() };
}

async function cachedFeed(store: StoreId, query: string): Promise<Fetched> {
  "use cache: remote";
  cacheLife(SHELF_LIFE);
  return { products: await searchFeed(store, query), at: new Date().toISOString() };
}

const SOURCE_NAMES: Record<Exclude<Origin, "leaflet" | "shop" | "yours">, string> = {
  pricey: "Pricey",
  feed: "Your feed",
};

function toOffer({ product, price, otherSize, double, loose, suspect }: Match, at: string): Offer {
  return {
    id: product.id,
    store: product.store,
    name: product.name,
    price,
    otherSize,
    double,
    loose,
    perKg: product.perKg ? product.price : undefined,
    origin: product.origin,
    seen: product.seen ?? at,
    sourceName: product.origin === "leaflet" ? `${STORES[product.store].name} leaflet` : product.origin === "shop" ? `${STORES[product.store].name}’s own site` : SOURCE_NAMES[product.origin as keyof typeof SOURCE_NAMES],
    sourceUrl: product.url,
    note: [product.note, suspect && "Far below similar products, so check it before you rely on it."].filter(Boolean).join(" ") || undefined,
    suspect: suspect || undefined,
    buy: product.buy,
    until: product.until,
    was: product.was,
    leaflet: product.leaflet,
  };
}

/**
 * Best first: not suspect, then as matched. At SPAR a special in the right size
 * goes first, because what else we have for it is patchy.
 */
const order = (o: Offer) => (o.suspect ? 2 : 0) + (o.store === "spar" && o.origin === "leaflet" && !o.otherSize ? 0 : 1);

const leafletFetch = async (spar?: SparChoice): Promise<Fetched> => ({ products: spar ? await leafletProducts(spar) : [], at: new Date().toISOString() });

export async function lookupPrices(text: string, spar?: SparChoice): Promise<PriceResult> {
  const staple = findCatalogItem(text);
  const query = staple?.search ?? staple?.name ?? text;
  const feeds = feedStores();

  const names = ["Pricey", "Leaflets", "Shop sites", ...feeds.map((s) => `${STORES[s].name} feed`)];
  const settled = await Promise.allSettled([
    cachedPricey(query),
    leafletFetch(spar),
    shopProducts().then((products) => ({ products, at: new Date().toISOString() })),
    ...feeds.map((s) => cachedFeed(s, query)),
  ]);
  const failed = names.filter((_, i) => settled[i].status === "rejected");
  settled.forEach((r, i) => r.status === "rejected" && console.warn(`${names[i]}: ${r.reason?.message}`));

  const seenAt = new Map<string, string>();
  const products = settled.flatMap((r) => (r.status === "fulfilled" ? r.value.products.map((p) => (seenAt.set(p.id, r.value.at), p)) : []));

  const { target, byStore } = matchProducts(text, products);
  const offers = Object.fromEntries(
    STORE_IDS.map((store) => {
      const found = byStore[store].map((m) => toOffer(m, seenAt.get(m.product.id)!));
      // Data you brought yourself beats what an aggregator says.
      const own = found.filter((o) => o.origin === "feed");
      return [store, (own.length ? own : found).sort((a, b) => order(a) - order(b))];
    }),
  ) as Record<StoreId, Offer[]>;

  const { name, size } = describe(text);
  return { key: itemKey(text), name, size: size ?? (target ? formatSize(target) : null), offers, failed };
}
