import type { RawProduct, StoreId } from "../types";
import { parseSize } from "../size";
import { request } from "./http";

/**
 * pricey.co.za lists shelf prices for Checkers, Woolworths and Pick n Pay.
 * We read its public search page, which its robots.txt allows. Its /api/ is
 * off limits there, so do not switch to that without asking them.
 */
const SEARCH = "https://www.pricey.co.za/search";

const STORE_NAMES: Record<string, StoreId> = {
  Checkers: "checkers",
  "Pick n Pay": "pnp",
  Woolworths: "woolworths",
  SPAR: "spar",
};

const CARD =
  /uppercase tracking-widest mb-0\.5">([^<]+)<[\s\S]*?href="(\/product\/[^"]+)"[^>]*><h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)>R[\s\u00a0]?([\d\s\u00a0]+[.,]\d\d)</g;

const decode = (s: string) =>
  s
    .replace(/<!--.*?-->|<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

export function parsePricey(html: string): RawProduct[] {
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  return [...body.matchAll(CARD)].flatMap(([, storeName, path, name, , amount]) => {
    const store = STORE_NAMES[decode(storeName)];
    const price = parseFloat(amount.replace(/[\s\u00a0]/g, "").replace(",", "."));
    if (!store || !(price > 0)) return [];
    const title = decode(name);
    return [
      {
        id: `pricey-${path.split("/").pop()}`,
        store,
        name: title,
        price,
        size: parseSize(title),
        url: `https://www.pricey.co.za${path}`,
        origin: "pricey" as const,
      },
    ];
  });
}

export async function searchPricey(query: string): Promise<RawProduct[]> {
  const res = await request(`${SEARCH}?${new URLSearchParams({ q: query })}`);
  const html = await res.text();
  const products = parsePricey(html);
  // A page that reports results we cannot read means their markup changed.
  if (!products.length && html.includes('href="/product/')) throw new Error("pricey.co.za page format changed");
  return products;
}
