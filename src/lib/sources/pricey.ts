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

/** Every real product has a UUID. The few that don't are samples, the same made-up prices on every search. */
const REAL = /\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
const rand = (amount: string) => parseFloat(amount.replace(/[\s\u00a0]/g, "").replace(",", "."));

export function parsePricey(html: string): RawProduct[] {
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  return [...body.matchAll(CARD)].flatMap((card) => {
    const [all, storeName, path, name, , amount] = card;
    const store = STORE_NAMES[decode(storeName)];
    const price = rand(amount);
    if (!store || !(price > 0) || !REAL.test(path)) return [];
    // A special shows the usual price straight after, struck through.
    const next = /^<\/p><p class="[^"]*line-through[^"]*">R[\s\u00a0]?([\d\s\u00a0]+[.,]\d\d)</.exec(body.slice(card.index + all.length - 1, card.index + all.length + 300));
    const was = next ? rand(next[1]) : 0;
    const title = decode(name);
    return [
      {
        id: `pricey-${path.split("/").pop()}`,
        store,
        name: title,
        price,
        was: was > price ? was : undefined,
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
  // Products on the page, but no card we can read, means their markup changed.
  // Cards from stores we do not cover are fine, and can be all there is.
  if (!products.length && html.includes('href="/product/') && html.search(CARD) < 0) throw new Error("pricey.co.za page format changed");
  return products;
}
