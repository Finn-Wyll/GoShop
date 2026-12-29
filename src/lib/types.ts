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

/** A rectangle on a page. Everything is in page widths, also `y`. */
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Where on which leaflet picture a price was read. */
export interface LeafletSpot {
  image: string;
  at: Area;
}

/** Where a price came from. Shown next to every price in the interface. */
export type Origin =
  | "shop" // listed on the shop's own site
  | "pricey" // listed on pricey.co.za, just now
  | "leaflet" // read off a picture of a store's leaflet
  | "feed" // a feed configured with <STORE>_FEED_URL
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
  /** The price is for a kilogram, weighed at the till. */
  perKg?: boolean;
  /** The name without its alternatives: "Tomato or Chilli Sauce" is also "Tomato Sauce". */
  plainName?: string;
  /** How many you get for `price`, in a deal like "3 for R50". */
  buy?: number;
  /** ISO date of the last day at this price. */
  until?: string;
  note?: string;
  /** The usual price, when this one is a special. */
  was?: number;
  /** ISO time it was seen, when that differs from the rest of its source. */
  seen?: string;
  leaflet?: LeafletSpot;
}

export const NO_SIZE = "size not given";

/** A product matched to a list item. */
export interface Offer {
  id: string;
  store: StoreId;
  name: string;
  /** What you pay at the till: for one pack, or for all of `buy` together. Never divided. */
  price: number;
  /** The pack's size, when it is not the one asked for, or that its name gives none. */
  otherSize?: string;
  /** Exactly twice the size asked for, so one can replace two. */
  double?: boolean;
  /** Matches the words less closely than something else this store sells. Never chosen unasked. */
  loose?: boolean;
  /** For goods sold by weight: the price of a kilogram. `price` is that times the kilograms wanted. */
  perKg?: number;
  origin: Origin;
  /** ISO date the price was seen. */
  seen: string;
  sourceName: string;
  sourceUrl?: string;
  note?: string;
  /** Far below similar products, so it may be out of date or misread. */
  suspect?: boolean;
  /** How many you get for `price`, in a deal like "3 for R50". */
  buy?: number;
  /** ISO date of the last day at this price. */
  until?: string;
  /** The usual price, when this one is a special. */
  was?: number;
  leaflet?: LeafletSpot;
}

/** SPAR's own regions, as its site codes them. Prices differ between them. */
export const SPAR_REGIONS = {
  EC: "Eastern Cape",
  KZN: "KwaZulu-Natal",
  LV: "Lowveld",
  NR: "North Rand",
  SR: "South Rand",
  WC: "Western Cape",
} as const;
export type SparRegion = keyof typeof SPAR_REGIONS;
/** Where the family shops. */
export const HOME_REGION: SparRegion = "KZN";
export const isSparRegion = (v: unknown): v is SparRegion => typeof v === "string" && Object.hasOwn(SPAR_REGIONS, v);

/** Which SPAR the shopper uses. `type` is SPAR, SUPERSPAR, KWIKSPAR or similar. */
export interface SparChoice {
  region: SparRegion;
  type: string;
}

export interface LeafletStatus extends SparChoice {
  /** Kinds of store with leaflets in this region. */
  types: string[];
  reading: boolean;
  done: number;
  total: number;
  /** SPAR pages left out because their pictures are too small to read. */
  small: number;
  stores: StoreSpecials[];
}

export interface StoreSpecials {
  store: StoreId;
  /** False when the site with its leaflets could not be reached. */
  reached: boolean;
  /** Specials that can be used today. */
  deals: number;
  /** ISO date the first of them end on. */
  until: string | null;
  /** Pages that could not be fetched or read. */
  failed: number;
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
