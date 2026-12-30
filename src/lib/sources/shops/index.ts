import { parseSize } from "../../size";
import { cardNote, today } from "../../specials";
import type { RawProduct, StoreId } from "../../types";
import { load } from "../leaflet/shelf";

/** What a shop's own site lists, kept small because a whole shop is stored in one file. */
export interface ShopProduct {
  id: string;
  name: string;
  price: number;
  was?: number;
  url?: string;
  /** When the name does not say it all: "677 g". */
  size?: string;
  /** The price is for a kilogram. */
  perKg?: true;
  /** What it costs with the shop's card, for one or for `buy` together. */
  card?: { price: number; buy?: number; until: string };
  /** ISO time it was read, when that was before the rest. */
  seen?: string;
}

export interface Shelf {
  /** ISO time it was read. */
  at: string;
  products: ShopProduct[];
}

/** The shops whose own sites can be read. Checkers turns automated visitors away. */
export const SHOPS = ["pnp", "woolworths"] as const satisfies StoreId[];
export type ShopId = (typeof SHOPS)[number];
export const shelfName = (shop: ShopId) => `shop-${shop}`;

const KEEP_DAYS = 30;

/** Adds what was just read to what was known, so an aisle that was missed keeps its last prices for a while. */
export function mergeShelves(old: Shelf | null, fresh: Shelf): Shelf {
  const read = new Set(fresh.products.map((p) => p.id));
  const oldest = new Date(Date.parse(fresh.at) - KEEP_DAYS * 86_400_000).toISOString();
  const kept = (old?.products ?? []).filter((p) => !read.has(p.id)).map((p) => ({ ...p, seen: p.seen ?? old!.at })).filter((p) => p.seen >= oldest);
  return { at: fresh.at, products: [...fresh.products, ...kept] };
}

/** One product, and once more at its card price when it has one. */
export function toRaw(store: ShopId, { card, size, ...p }: ShopProduct, at: string): RawProduct[] {
  const shelf: RawProduct = {
    ...p, id: `shop-${store}-${p.id}`, store, origin: "shop", seen: p.seen ?? at,
    size: p.perKg ? { value: 1000, unit: "g" } : parseSize(size ?? p.name),
  };
  if (!card) return [shelf];
  return [shelf, { ...shelf, ...card, id: `${shelf.id}-card`, was: card.buy ? undefined : p.price, note: cardNote(store) }];
}

const made = new WeakMap<Shelf, RawProduct[]>();

/** Everything last read off the shops' own sites. */
export async function shopProducts(): Promise<RawProduct[]> {
  const shelves = await Promise.all(
    SHOPS.map(async (store) => {
      const shelf = await load<Shelf>(shelfName(store));
      if (!shelf) return [];
      const known = made.get(shelf);
      if (known) return known;
      const products = shelf.products.flatMap((p) => toRaw(store, p, shelf.at));
      made.set(shelf, products);
      return products;
    }),
  );
  const day = today();
  return shelves.flat().filter((p) => !p.until || p.until >= day);
}
