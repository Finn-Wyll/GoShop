import type { RawProduct, StoreId } from "../types";
import { STORE_IDS } from "../types";
import { parseSize } from "../size";
import { request } from "./http";

/**
 * Optional feeds for data you have your own access to. Set CHECKERS_FEED_URL,
 * PNP_FEED_URL, WOOLWORTHS_FEED_URL or SPAR_FEED_URL to an https URL holding
 * "{query}". It must answer with [{ name, price, url? }].
 */
export function feedUrl(store: StoreId): string | undefined {
  return process.env[`${store.toUpperCase()}_FEED_URL`] || undefined;
}

export const feedStores = () => STORE_IDS.filter((s) => feedUrl(s));

export async function searchFeed(store: StoreId, query: string): Promise<RawProduct[]> {
  const url = feedUrl(store);
  if (!url) return [];
  const token = process.env[`${store.toUpperCase()}_FEED_TOKEN`];
  const res = await request(url.replace("{query}", encodeURIComponent(query)), {
    headers: { accept: "application/json", ...(token && { authorization: `Bearer ${token}` }) },
  });
  const rows: unknown = await res.json();
  if (!Array.isArray(rows)) throw new Error(`${store} feed did not return a list`);
  return rows.flatMap((r, i): RawProduct[] =>
    typeof r?.name === "string" && Number(r.price) > 0
      ? [{ id: `feed-${store}-${i}`, store, name: r.name, price: Number(r.price), size: parseSize(r.name), url: r.url, origin: "feed" }]
      : [],
  );
}
