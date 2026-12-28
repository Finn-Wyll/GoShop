export const STORE_IDS = ["checkers", "pnp", "woolworths", "spar"] as const;
export type StoreId = (typeof STORE_IDS)[number];

export const STORES: Record<StoreId, { name: string; site: string }> = {
  checkers: { name: "Checkers", site: "https://www.checkers.co.za" },
  pnp: { name: "Pick n Pay", site: "https://www.pnp.co.za" },
  woolworths: { name: "Woolworths", site: "https://www.woolworths.co.za" },
  spar: { name: "SPAR", site: "https://www.spar.co.za" },
};

export type Unit = "g" | "ml" | "count";
export interface Size {
  value: number;
  unit: Unit;
}

/** Where a price came from. Shown next to every price in the interface. */
export type Origin =
  | "pricey" // listed on pricey.co.za, just now
  | "feed" // a feed configured with <STORE>_FEED_URL
  | "published" // a dated price from a published survey
  | "yours"; // typed in by the shopper

/** A product as a source describes it, before matching. */
export interface RawProduct {
  id: string;
  store: StoreId;
  name: string;
  price: number;
  size?: Size;
  url?: string;
  origin: Origin;
}

/** A product matched to a list item. */
export interface Offer {
  id: string;
  store: StoreId;
  name: string;
  /** Price for the size that was asked for. Differs from shelfPrice when scaled. */
  price: number;
  shelfPrice: number;
  /** Set when the pack is a different size and `price` was worked out from it. */
  scaledFrom?: string;
  origin: Origin;
  /** ISO date the price was seen. */
  seen: string;
  sourceName: string;
  sourceUrl?: string;
  note?: string;
}

export interface PriceResult {
  key: string;
  name: string;
  size: string | null;
  offers: Record<StoreId, Offer[]>;
  /** Sources that could not be reached for this item. */
  failed: string[];
}

export interface ListItem {
  id: string;
  text: string;
  qty: number;
}
