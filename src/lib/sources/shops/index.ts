import { parseSize } from "../../size";
import type { RawProduct, StoreId } from "../../types";
import { load } from "../leaflet/shelf";

/** What a shop's own site lists, kept small because a whole shop is stored in one file. */
export interface ShopProduct {
  id: string;
  name: string;
  price: number;
  was?: number;
  url?: string;
  /** ISO time it was read, when that was before the rest. */
  seen?: string;
}

export interface Shelf {
  /** ISO time it was read. */
  at: string;
  products: ShopProduct[];
}

/** The shops whose own sites can be read. Checkers and Pick n Pay turn automated visitors away. */
export const SHOPS = ["woolworths"] as const satisfies StoreId[];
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

const made = new WeakMap<Shelf, RawProduct[]>();

/** Everything last read off the shops' own sites. */
export async function shopProducts(): Promise<RawProduct[]> {
  const shelves = await Promise.all(
    SHOPS.map(async (store) => {
      const shelf = await load<Shelf>(shelfName(store));
      if (!shelf) return [];
      const known = made.get(shelf);
      if (known) return known;
      const products = shelf.products.map((p): RawProduct => ({ ...p, id: `shop-${store}-${p.id}`, store, size: parseSize(p.name), origin: "shop", seen: p.seen ?? shelf.at }));
      made.set(shelf, products);
      return products;
    }),
  );
  return shelves.flat();
}
