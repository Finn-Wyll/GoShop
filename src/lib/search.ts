import { CATALOG, findCatalogItem, words, type CatalogItem } from "./catalog";
import { parseList } from "./parse";
import { parseSize, stripSize } from "./size";

export interface Search {
  /** Groceries we know that fit, best first. */
  items: CatalogItem[];
  /** The words without the quantity, when they are not simply one of `items`. */
  asTyped: string | null;
  qty: number;
  /** More than one item was typed, such as "milk, bread". */
  several: string[];
  /** What Enter adds, as text for the list. */
  first: string | null;
}

const INDEX = CATALOG.map((item) => ({ item, name: words(item.name), phrases: [item.name, ...item.aliases].map((a) => words(a).join(" ")) }))
  .map((e) => ({ ...e, all: [...new Set(e.phrases.flatMap((p) => p.split(" ")))] }));

/** Lower is better. Null means the item does not fit. */
function rank(e: (typeof INDEX)[number], typed: string[]): number | null {
  if (!typed.every((t) => e.all.some((w) => w.startsWith(t)))) return null;
  const phrase = typed.join(" ");
  if (e.phrases.includes(phrase)) return 0;
  if (e.phrases.some((p) => p.startsWith(phrase))) return 1;
  return typed.every((t) => e.name.some((w) => w.startsWith(t))) ? 2 : 3;
}

/** One letter wrong, missing, extra or swapped. */
export function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

function find(text: string): CatalogItem[] {
  const typed = words(stripSize(text));
  if (!typed.length) return [];
  const ranked = INDEX.flatMap((e) => {
    const r = rank(e, typed);
    return r === null ? [] : [{ item: e.item, r }];
  });
  if (ranked.length) return ranked.sort((a, b) => a.r - b.r).map((e) => e.item);
  // Nothing fits, so allow for a slip of the finger.
  return INDEX.filter((e) => typed.every((t) => e.all.some((w) => w.startsWith(t) || (t.length > 3 && (nearly(t, w) || nearly(t, w.slice(0, t.length))))))).map((e) => e.item);
}

export function search(draft: string, limit = 6): Search {
  const lines = parseList(draft);
  if (lines.length > 1) return { items: [], asTyped: null, qty: 1, several: lines.map((l) => (l.qty > 1 ? `${l.qty} ${l.text}` : l.text)), first: draft };
  const { text, qty } = lines[0] ?? { text: "", qty: 1 };
  if (!text) return { items: [], asTyped: null, qty: 1, several: [], first: null };
  const exact = findCatalogItem(text);
  const items = find(text).slice(0, limit);
  const asTyped = exact ? null : text;
  // A size we do not keep, like "cheddar 900g", is a clear wish for that very pack.
  const first = exact?.name ?? (parseSize(text) || !items.length ? text : items[0].name);
  return { items: exact ? [exact, ...items.filter((i) => i !== exact)] : items, asTyped, qty, several: [], first };
}
