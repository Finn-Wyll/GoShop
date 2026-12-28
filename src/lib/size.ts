import type { Size } from "./types";

const UNITS: Record<string, [Size["unit"], number]> = {
  kg: ["g", 1000],
  g: ["g", 1],
  gr: ["g", 1],
  l: ["ml", 1000],
  lt: ["ml", 1000],
  litre: ["ml", 1000],
  liter: ["ml", 1000],
  litres: ["ml", 1000],
  ml: ["ml", 1],
  pack: ["count", 1],
  pk: ["count", 1],
  s: ["count", 1],
  "'s": ["count", 1],
  rolls: ["count", 1],
  bags: ["count", 1],
};

const SIZE =
  /(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*-?\s*(kg|gr|g|litres?|liter|lt|l|ml|pack|pk|'?s|rolls|bags)\b(?:\s*x\s*(\d+)\b)?/i;

/** Reads the first pack size in a product name: "6 x 200ml", "2.5 kg", "18 Pack". */
export function parseSize(text: string): Size | undefined {
  const m = SIZE.exec(text);
  if (!m) return undefined;
  const [unit, factor] = UNITS[m[3].toLowerCase()];
  const value = parseFloat(m[2].replace(",", ".")) * factor * Number(m[1] ?? 1) * Number(m[4] ?? 1);
  return value > 0 ? { value, unit } : undefined;
}

export function stripSize(text: string): string {
  return text.replace(SIZE, " ").replace(/\s+/g, " ").trim();
}

export function formatSize({ value, unit }: Size): string {
  const n = (v: number) => String(Math.round(v * 100) / 100);
  if (unit === "count") return `${n(value)} pack`;
  if (value >= 1000) return `${n(value / 1000)} ${unit === "g" ? "kg" : "L"}`;
  return `${n(value)} ${unit}`;
}

/** How `size` compares with `target`: 1 means the same, undefined means not comparable. */
export function sizeRatio(size: Size | undefined, target: Size): number | undefined {
  if (!size || size.unit !== target.unit) return undefined;
  return size.value / target.value;
}
