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
}

export interface Shelf {
  /** ISO time it was read. */
  at: string;
  products: ShopProduct[];
}

/** The shops whose own sites can be read. Checkers turns automated visitors away. */
export const SHOPS = ["woolworths", "pnp"] as const satisfies StoreId[];
export type ShopId = (typeof SHOPS)[number];
export const shelfName = (shop: ShopId) => `shop-${shop}`;

const made = new WeakMap<Shelf, RawProduct[]>();

/** Everything last read off the shops' own sites. */
export async function shopProducts(): Promise<RawProduct[]> {
  const shelves = await Promise.all(
    SHOPS.map(async (store) => {
      const shelf = await load<Shelf>(shelfName(store));
      if (!shelf) return [];
      const known = made.get(shelf);
      if (known) return known;
      const products = shelf.products.map((p): RawProduct => ({ ...p, id: `shop-${store}-${p.id}`, store, size: parseSize(p.name), origin: "shop", seen: shelf.at }));
      made.set(shelf, products);
      return products;
    }),
  );
  return shelves.flat();
}
