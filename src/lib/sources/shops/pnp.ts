import { today } from "../../specials";
import { request } from "../http";
import type { ShopProduct } from "./index";
import { readSlowly, type Deliver } from "./slowly";

/**
 * Pick n Pay's own aisles, through the request its aisle pages make for their
 * products. Its robots.txt asks for one page every ten seconds, between 04:00
 * and 08:45 UTC, and nothing under /search/, /cart or a shopper's own lists.
 */
const SITE = "https://www.pnp.co.za/";
/** The branch the site shows to a visitor who gave no address. */
const BRANCH = "WC21";
const FIELDS = "products(code,name,price(FULL),averageWeight,potentialPromotions(FULL),available),pagination(DEFAULT)";
const PAGE_SIZE = 72;
const PATIENCE_MS = 45_000;
const OPENS = 4 * 60;
/** A little early, so the last page is not late. */
const CLOSES = 8 * 60 + 43;
/** Fresh and everyday food first, in case there is no time for it all. */
const DEPARTMENTS = [
  "fresh-fruit-and-vegetables", "milk-dairy-and-eggs", "fresh-meat-poultry-and-seafood", "bakery", "frozen-food", "deli-and-party",
  "food-cupboard", "household-and-cleaning", "coffee-tea-and-hot-drinks", "beverages", "chocolates-chips-and-snacks", "personal-care-and-hygiene",
].map((d) => `${d}-423144840`);

interface Listed {
  code: string;
  name: string;
  available?: boolean;
  price?: { value?: number; oldPrice?: number; formattedValue?: string };
  averageWeight?: { value?: number };
  potentialPromotions?: { promotionDisplayType?: string; promotionTextMessage?: string; startDate?: string; endDate?: string }[];
}
interface Answer {
  products?: Listed[];
  pagination?: { totalPages?: number };
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** The lowest price with a Smart Shopper card: "R119.99" or "2 For R46.00". Combos of different things are left out. */
function cardDeal(p: Listed, price: number, now: number): ShopProduct["card"] {
  const deals = (p.potentialPromotions ?? []).flatMap((d) => {
    const said = /^(?:(?:any )?(\d+) for )?R\s?(\d+(?:\.\d\d)?)$/i.exec(d.promotionTextMessage?.trim() ?? "");
    const ends = Date.parse(d.endDate ?? "");
    if (!said || d.promotionDisplayType !== "SMART_SHOPPER" || !(ends > now) || Date.parse(d.startDate ?? "") > now) return [];
    const buy = Number(said[1] ?? 1);
    const deal = { price: Number(said[2]), buy: buy > 1 ? buy : undefined, until: today(new Date(ends)) };
    return deal.price < price * buy ? [deal] : [];
  });
  return deals.sort((a, b) => (a.buy ?? 1) - (b.buy ?? 1) || a.price - b.price)[0];
}

export function parseAnswer(answer: Answer, now = Date.now()): ShopProduct[] {
  return (answer.products ?? []).flatMap((p) => {
    const price = cents(Number(p.price?.value));
    if (!(price > 0) || p.available === false) return [];
    const was = cents(Number(p.price!.oldPrice));
    const perKg = /\/kg$/i.test(p.price!.formattedValue ?? "") || undefined;
    // "Drumsticks 6 Pack" is priced by what the average pack weighs.
    const grams = perKg ? 0 : Math.round(Number(p.averageWeight?.value ?? 0) * 1000);
    const name = p.name.replace(/\s+/g, " ").trim();
    return [{
      id: p.code.replace(/^0+/, ""),
      name: grams ? `${name}, about ${grams} g` : name,
      price,
      size: grams ? `${grams} g` : undefined,
      perKg,
      was: was > price ? was : undefined,
      url: `${SITE}${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}/p/${p.code}`,
      card: perKg ? undefined : cardDeal(p, price, now),
    }];
  });
}

/** Whether Pick n Pay takes automated visitors at this time. */
export function isOpen(now = new Date()): boolean {
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  return minute >= OPENS && minute < CLOSES;
}

/** Reads every department unless told which categories, by the last part of their address. */
export async function readPnp(deliver: Deliver, only: string[] = []) {
  if (!isOpen()) {
    console.warn("Pick n Pay takes automated visitors from 04:00 to 08:45 UTC only, so it was left for next time.");
    return;
  }
  const visit = async (page: string) => {
    const [category, at = "0"] = page.split("#");
    const ask = new URLSearchParams({ fields: FIELDS, query: `:relevance:allCategories:${category}`, pageSize: String(PAGE_SIZE), currentPage: at, storeCode: BRANCH, lang: "en", curr: "ZAR" });
    const res = await request(`${SITE}pnphybris/v2/pnp-spa/products/search?${ask}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }, PATIENCE_MS);
    const answer = (await res.json()) as Answer;
    const pages = at === "0" ? (answer.pagination?.totalPages ?? 1) : 0;
    return { products: parseAnswer(answer), more: Array.from({ length: Math.max(0, pages - 1) }, (_, i) => `${category}#${i + 1}`) };
  };
  await readSlowly("Pick n Pay", only.length ? [...only] : [...DEPARTMENTS], visit, deliver, isOpen);
}
