import { findCatalogItem, words } from "./catalog";
import { formatSize, parseSize, stripSize } from "./size";
import type { ListItem } from "./types";

const MAX_QTY = 99;

/** "2x milk", "milk x2" and "2 milk" all mean two of milk. "2l milk" does not. */
export function parseLine(line: string): Omit<ListItem, "id"> | null {
  let text = line
    .replace(/^\s*(?:(?:[-*•]|\[[ x]?\]|\d+[.)](?=\s))\s*)+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  let qty = 1;
  const lead = /^(\d{1,2})\s*[x×]\s+(?=\D)/i.exec(text) ?? /^(\d{1,2}) (?=[a-z]{3,})(?!eggs?\b|pack\b|litres?\b|rolls\b|ply\b)/i.exec(text);
  const tail = /\s+[x×]\s*(\d{1,2})$/i.exec(text) ?? /\s+\((\d{1,2})\)$/.exec(text);
  if (lead) {
    qty = Number(lead[1]);
    text = text.slice(lead[0].length);
  } else if (tail) {
    qty = Number(tail[1]);
    text = text.slice(0, tail.index);
  }
  text = text.trim();
  if (!/[a-z]/i.test(text)) return null;
  return { text, qty: Math.min(Math.max(qty, 1), MAX_QTY) };
}

/** Splits typed or pasted text into items: one per line, or separated by commas. */
export function parseList(input: string): Omit<ListItem, "id">[] {
  return input
    .split(/\n|;|,(?!\d)/)
    .map(parseLine)
    .filter((i) => i !== null);
}

/** The same product typed two ways gets the same key. */
export function itemKey(text: string): string {
  const staple = findCatalogItem(text);
  if (staple) return staple.id;
  const size = parseSize(text);
  return [...words(stripSize(text)), size ? formatSize(size) : ""].join(" ").trim();
}

export function describe(text: string): { name: string; size: string | null } {
  const staple = findCatalogItem(text);
  if (staple) return { name: staple.name, size: staple.size };
  const size = parseSize(text);
  const name = stripSize(text) || text;
  return { name: name[0].toUpperCase() + name.slice(1), size: size ? formatSize(size) : null };
}
