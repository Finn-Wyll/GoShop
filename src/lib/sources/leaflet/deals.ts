import type { Area } from "../../types";
import type { TextBox } from "./read";

/** One priced product on a leaflet page. */
export interface Deal {
  name: string;
  /** What you pay at the till for `buy` of them. */
  price: number;
  /** How many you must take to get the price. */
  buy: number;
  perKg: boolean;
  /** Needs the store's own card. */
  card: boolean;
  /** Where on the page it was read, so it can be checked against the picture. */
  at: Area;
}

export interface Page {
  deals: Deal[];
  /** First and last day of the specials, as ISO dates. Null when the page does not say. */
  from: string | null;
  to: string | null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY = String.raw`(\d{1,2})\s*([a-z]{3,9})\s*(20\d\d)?`;
/** The two dates of an offer, and what stands between them. Small print is often misread, so any words will do. */
const SPAN = new RegExp(String.raw`(\D{0,24})${DAY}(\D{1,30}?)${DAY}`, "gi");

/** Reads "from 28 December 2026 up to and including 3 January 2027", with or without its spaces. */
export function parseDates(text: string): Pick<Page, "from" | "to"> {
  const iso = (day: string, month: string, year: string | undefined) => {
    const at = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
    return at < 0 || !year ? null : `${year}-${String(at + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
  };
  const spans = [...text.matchAll(SPAN)].flatMap(([, before, d1, m1, y1, between, d2, m2, y2]) => {
    // A campaign or competition runs longer than the prices do.
    if (/campa|compet/i.test(before)) return [];
    const to = iso(d2, m2, y2 ?? y1);
    let from = iso(d1, m1, y1 ?? y2);
    // "28 December up to 3 January 2027" starts the year before.
    if (from && to && from > to && !y1) from = `${Number(from.slice(0, 4)) - 1}${from.slice(4)}`;
    return from && to && from <= to ? [{ from, to, worded: /up|to|unt|cl/i.test(between) }] : [];
  });
  const best = spans.find((s) => s.worded) ?? spans[0];
  return { from: best?.from ?? null, to: best?.to ?? null };
}

/** Puts back the spaces the reader drops in small print. */
export const tidy = (s: string) =>
  s
    .replace(/^0(?=[a-z])/, "O")
    .replace(/^1&J/, "I&J")
    .replace(/([a-z\d&])(or|and)(?=[A-Z\d])/g, "$1 $2 ")
    .replace(/([a-z])(?<!\bMc)([A-Z])/g, "$1 $2")
    .replace(/SPAR(?=[A-Z][a-z])/g, "SPAR ")
    .replace(/([a-z]{3})by(?= SPAR\b)/g, "$1 by")
    .replace(/([a-z]{2}[aeowx])or(?= [A-Z])/g, "$1 or")
    .replace(/,(?=[A-Za-z])/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

export const height = (b: Area) => b.y1 - b.y0;
export const middle = (b: Area) => (b.x0 + b.x1) / 2;
export const median = (n: number[]) => [...n].sort((a, b) => a - b)[n.length >> 1];

export const SIZE = /\d\s*(?:g|kg|ml|l|litre|s|sheets?)\b|\bper kg\b/i;
const TAG = /^(?:save|with|each|per|buy|any|all|for$|extra|only|combo|[^\w%]*\d*[^\w%]*$)|rewards/i;
/** Text the reader gave up on, or took for another script. */
const UNREAD = /^[^\x20-\x7e]+$|^\?$/;
/** Shelf prices end in these. Anything else is more likely a misread digit. */
export const CENTS = new Set(["00", "49", "50", "90", "95", "99"]);

/**
 * Whether a price is as wide as its digits should print. The reader can swallow a
 * repeated digit, "14500" as "1450", and the gap that leaves is the only sign of it.
 * Widths are in heights of the price, measured on 273 prices from five regions.
 */
export const fits = (b: Area, rands: string, rest = 0.61) => {
  const expected = rest + [...rands].reduce((sum, d) => sum + (d === "1" ? 0.3 : 0.63), 0);
  const ratio = (b.x1 - b.x0) / height(b) / expected;
  return ratio > 0.85 && ratio < 1.35;
};

/** Lines set in one column, one under the other. */
export function blocks(lines: TextBox[]): TextBox[][] {
  const group = lines.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i])));
  lines.forEach((a, i) =>
    lines.forEach((b, j) => {
      const h = Math.min(height(a), height(b));
      const gap = b.y0 - a.y1;
      if (i === j || b.y0 <= a.y0 || gap < -0.6 * h || gap > 0.45 * h || Math.max(height(a), height(b)) > 1.5 * h) return;
      if ([a.x0 - b.x0, a.x1 - b.x1, middle(a) - middle(b)].some((d) => Math.abs(d) < 0.55 * h)) group[root(j)] = root(i);
    }),
  );
  const found = [...Map.groupBy(lines, (_, i) => root(i)).values()].map((block) => block.sort((a, b) => a.y0 - b.y0));

  // Labels end in a size. If one doesn't and carries on a line further down, the line between was hidden.
  for (const top of found) {
    const last = top.at(-1);
    if (!last || top.some((b) => SIZE.test(b.text))) continue;
    const h = height(last);
    const rest = found.find((o) => o !== top && o.length && o[0].y0 > last.y1 && o[0].y0 - last.y1 < 1.4 * h && Math.abs(o[0].x0 - last.x0) < 0.3 * h);
    if (rest) top.push(...rest.splice(0));
  }
  return found.filter((block) => block.length);
}

/** The smallest rectangle around all of them. */
export const around = (all: Area[]): Area => ({
  x0: Math.min(...all.map((b) => b.x0)),
  y0: Math.min(...all.map((b) => b.y0)),
  x1: Math.max(...all.map((b) => b.x1)),
  y1: Math.max(...all.map((b) => b.y1)),
});

export const distance = (a: Area, b: Area) => Math.hypot(Math.max(0, b.x0 - a.x1, a.x0 - b.x1), Math.max(0, b.y0 - a.y1, a.y0 - b.y1));

/** Packs carry text too, nearly all of it in capitals. The leaflet's own labels are not. */
export const isPack = (block: TextBox[]) => {
  const words = block.map((b) => b.text).join(" ").replace(/\bSPAR\b/g, "").match(/[A-Za-z]{3,}/g) ?? [];
  return !words.length || words.filter((w) => w === w.toUpperCase()).length > words.length / 2;
};

/** The words of a label that say what the product is. */
export const says = (name: string) => name.replace(SIZE, "").match(/[A-Za-z]{3,}/g)?.filter((w) => !/^(assorted|spar|excl|incl)$/i.test(w)) ?? [];

export const inPageOrder = (a: Deal, b: Deal) => a.at.y0 - b.at.y0 || a.at.x0 - b.at.x0;

/** Pairs each price on a page with the product label beside it. Leaves out what it can't read clearly. */
export function parsePage(boxes: TextBox[]): Page {
  const dates = parseDates(boxes.map((b) => b.text).join(" "));
  const sized = boxes.filter((b) => /^(?:Assorted|\d+(?:\.\d+)?\s*(?:g|kg|ml|litre))$/i.test(b.text));
  if (!sized.length) return { deals: [], ...dates };
  const print = median(sized.map(height));

  const prices = boxes.flatMap((box) => {
    const digits = /^R?(\d{1,4})[.,]?(\d\d)$/.exec(box.text.replace(/\s/g, ""));
    return digits && height(box) > 1.8 * print && CENTS.has(digits[2]) && fits(box, digits[1]) ? [{ box, price: Number(`${digits[1]}.${digits[2]}`) }] : [];
  });
  const labels = blocks(boxes.filter((b) => height(b) > 0.65 * print && height(b) < 1.9 * print && !TAG.test(b.text) || (SIZE.test(b.text) && height(b) < 1.9 * print && !TAG.test(b.text.replace(/^[\d\s.]+/, "")))))
    .filter((block) => !isPack(block));

  const pairs = prices
    .flatMap((p) => labels.map((label) => ({ p, label, far: distance(p.box, around(label)) })))
    .filter((c) => c.far < 5 * print)
    .sort((a, b) => a.far - b.far);
  const used = new Set<unknown>();
  const deals = pairs.flatMap(({ p, label }): Deal[] => {
    if (used.has(p) || used.has(label)) return [];
    used.add(p).add(label);
    const { box, price } = p;
    const h = height(box);
    const under = boxes.filter((b) => b.y0 > box.y0 + 0.4 * h && b.y0 < box.y1 + h && b.x1 > box.x0 && b.x0 < box.x1 + 0.5 * h).map((b) => b.text).join(" ");
    const beside = boxes.filter((b) => b !== box && b.x0 > box.x0 - 0.6 * h && b.x1 < box.x0 + 0.3 * h && b.y1 > box.y0 && b.y0 < box.y1);
    const tag = beside.filter((b) => /^(BUY|ANY|ALL|FOR|[2-9])$/.test(b.text)).map((b) => b.text);
    // A combo is several products for one price, so it says nothing about any one of them.
    if (/combo/i.test(under) || tag.includes("ALL")) return [];
    const multi = tag.some((t) => /[A-Z]/.test(t));
    const counts = new Set(tag.filter((t) => /\d/.test(t)));
    if (multi && counts.size !== 1) return [];
    // Without a readable tag, a price in whole rands is most likely for more than one, and so is one with a smudge as tall as a tag.
    if (!multi && (price % 1 === 0 || beside.some((b) => UNREAD.test(b.text) && height(b) > 0.45 * h && Math.abs(b.x1 - box.x0) < 0.2 * h))) return [];
    const buy = multi ? Number([...counts][0]) : 1;
    const perKg = /per\s*kg/i.test(under);
    const name = tidy(label.map((b) => b.text).join(" "));
    if (!says(name).length || !(perKg || SIZE.test(name))) return [];
    return [{ name, price, buy, perKg, card: /save|card/i.test(under), at: around([box, ...label]) }];
  });
  return { deals: deals.sort(inPageOrder), ...dates };
}
