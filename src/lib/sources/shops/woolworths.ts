import { request } from "../http";
import type { ShopProduct } from "./index";

/**
 * Woolworths' own aisle pages. Its robots.txt allows these, but not its search
 * or the second page of an aisle, so a long aisle is read through its smaller ones.
 */
const SITE = "https://www.woolworths.co.za/";
const SITEMAP = "https://content.woolworthsstatic.co.za/sitemap/food.xml";
const ROOT = `${SITE}browse/food-south-africa/`;
const DEPARTMENTS = [
  "fruit-vegetables-salads", "milk-dairy-eggs", "meat-poultry-fish", "pantry", "bakery", "frozen-food",
  "beverages-juices", "household", "cleaning", "toiletries-health", "baby", "pets", "chocolates-sweets-snacks",
];
const SKIP = new RegExp(
  `/(?:${[
    "4-and-6", "2026-", "home-spa", "hot-cross", "in-season", "easy-", "for-the-air", "plant-based", "gluten-free", "halaal", "braai", "biltong",
    "kebabs", "burgers", "venison", "offal", "crumbed", "coated", "frozen-ready", "treat-sized", "energy-sport", "non-alcoholic", "furniture", "waffles",
    "fresh-gravy", "olives", "goats-dairy", "goat-", "dairy-snacks", "lactose", "coconut", "sparkling-", "single-origin", "stilton", "brie-", "emmental",
    "speciality", "prepared-", "frozen-food/(?:pets|baby|desserts)", "body-", "hand-foot", "health-pharmacy", "home-", "mens-", "kids", "facial", "sun-prot",
    "baby-(?:pharmacy|toiletries|meals|cereals)", "pet-", "pets/cleaning", "books", "batteries", "insect", "cooking-storage", "shoppers", "air-fresh",
    "entertaining", "flavours-of", "global-", "fresh-bakery-counter", "cakes-", "croissants", "fruit-mince", "teatime", "custards.*/cones",
  ].join("|")})`,
);
/** It stopped answering when asked every second and a half. */
const PAUSE_MS = 10_000;
const RECORD = '{"matched_terms":';

interface Listed {
  value?: string;
  data?: { id?: string; url?: string; p10?: number; p10_wp?: number; p10_kg?: number };
}

/** The end of the JSON object that starts at `from`. */
function objectEnd(text: string, from: number): number {
  let depth = 0;
  let quoted = false;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && !--depth) return i + 1;
  }
  return -1;
}

/** The products on an aisle page, and how many the aisle holds in all. `p10` is the price shown to a visitor who gave no address. */
export function parseAisle(html: string): { products: ShopProduct[]; total: number } {
  const products: ShopProduct[] = [];
  for (let at = html.indexOf(RECORD); at >= 0; ) {
    const end = objectEnd(html, at);
    if (end < 0) break;
    const { value, data } = JSON.parse(html.slice(at, end)) as Listed;
    const price = Number(data?.p10);
    if (value && data?.id && price > 0) {
      const was = Number(data.p10_wp);
      products.push({ id: data.id, name: value.replace(/\s+/g, " ").trim(), price, was: was > price ? was : undefined, url: data.url && SITE + data.url });
    }
    at = html.indexOf(RECORD, end);
  }
  return { products, total: Number(/"total_num_results":(\d+)/.exec(html)?.[1] ?? 0) };
}

/** Every aisle of the food site that can hold everyday groceries, as paths. */
export function parseSitemap(xml: string): string[] {
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)/g)].flatMap(([, url]) => (url.startsWith(ROOT) ? [url.slice(ROOT.length).replace(/\/$/, "")] : []));
  return [...new Set(paths)].filter((p) => DEPARTMENTS.includes(p.split("/")[0]) && !SKIP.test(`/${p}`));
}

export async function readWoolworths(): Promise<ShopProduct[]> {
  const paths = parseSitemap(await (await request(SITEMAP)).text());
  const below = (parent: string) => paths.filter((p) => p.startsWith(`${parent}/`) && p.split("/").length === parent.split("/").length + 1);
  const queue = DEPARTMENTS.flatMap(below);
  const found = new Map<string, ShopProduct>();
  let failed = 0;
  let missed = 0;
  let pages = 0;
  for (let path = queue.shift(); path; path = queue.shift()) {
    await new Promise((r) => setTimeout(r, PAUSE_MS));
    try {
      const { products, total } = parseAisle(await (await request(ROOT + path)).text());
      for (const p of products) found.set(p.id, p);
      if (total > products.length) queue.push(...below(path));
      pages++;
      missed = 0;
    } catch (e) {
      console.warn(`Woolworths, ${path}: ${(e as Error).message}`);
      failed++;
      // A shop that stops answering is left alone, keeping what was read.
      if (++missed > 2) break;
    }
  }
  if (!found.size) throw new Error("Woolworths could not be read");
  console.log(`Woolworths: ${found.size} products on ${pages} pages, ${failed} failed`);
  return [...found.values()];
}
