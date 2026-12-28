import { catalogSize, findCatalogItem, words } from "./catalog";
import { formatSize, parseSize, sizeRatio, stripSize } from "./size";
import type { RawProduct, Size, StoreId } from "./types";
import { STORE_IDS } from "./types";

export interface Match {
  product: RawProduct;
  price: number;
  scaledFrom?: string;
  /** Far below everything similar, so more likely an old listing than a bargain. */
  suspect: boolean;
}

const SAME = 0.03;
/** Packs between these multiples of the wanted size can stand in, scaled by size. */
const SCALE_RANGE = [0.45, 2.6] as const;
const NOT_THE_PRODUCT = /flavou?r|scented|x \d{2}\b/i;
const PER_STORE = 6;
/** Below this share of the usual price for the same size, a listing is suspect. */
const SUSPECT_BELOW = 0.6;
const SUSPECT_SAMPLE = 5;
/** It must also stand alone, since a run of cheap house brands is real: few listings that low, then a jump to the next price. */
const SUSPECT_SHARE = 0.25;
const SUSPECT_GAP = 1.4;

/** The highest price to distrust, given the prices of everything the same size. */
function suspectCeiling(sorted: number[]): number {
  if (sorted.length < SUSPECT_SAMPLE) return 0;
  const low = sorted[sorted.length >> 1] * SUSPECT_BELOW;
  return Math.max(0, ...sorted.filter((price, i) => price < low && (i + 1) / sorted.length <= SUSPECT_SHARE && sorted[i + 1] > price * SUSPECT_GAP));
}

interface Candidate {
  product: RawProduct;
  /** Words after the last search word: "Peanut Butter Biscuits" is a biscuit. */
  trailing: number;
}

function candidates(text: string, products: RawProduct[]): Candidate[] {
  const staple = findCatalogItem(text);
  if (staple) {
    return products
      .filter((p) => [p.name, p.plainName ?? p.name].some((name) => staple.must.every((re) => re.test(name)) && !staple.not?.test(name)))
      .map((product) => ({ product, trailing: 0 }));
  }
  const wanted = words(stripSize(text));
  if (!wanted.length) return [];
  return products.flatMap((product) => {
    if (NOT_THE_PRODUCT.test(product.name) && !NOT_THE_PRODUCT.test(text)) return [];
    const has = words(stripSize(product.plainName ?? product.name));
    if (!wanted.every((w) => has.includes(w))) return [];
    const last = Math.max(...wanted.map((w) => has.lastIndexOf(w)));
    return [{ product, trailing: has.length - 1 - last }];
  });
}

/** When no size was typed, compare the pack size the most stores sell. */
function commonSize(found: Candidate[]): Size | undefined {
  const tally = new Map<string, { size: Size; stores: Set<StoreId>; count: number }>();
  for (const { product, trailing } of found) {
    if (!product.size || trailing > 1) continue;
    const key = formatSize(product.size);
    const entry = tally.get(key) ?? { size: product.size, stores: new Set(), count: 0 };
    entry.stores.add(product.store);
    entry.count++;
    tally.set(key, entry);
  }
  return [...tally.values()].sort((a, b) => b.stores.size - a.stores.size || b.count - a.count)[0]?.size;
}

export function matchProducts(text: string, products: RawProduct[]) {
  const staple = findCatalogItem(text);
  const found = candidates(text, products);
  const target = staple ? catalogSize(staple) : (parseSize(text) ?? commonSize(found));

  const usual = target
    ? found.filter((c) => Math.abs((sizeRatio(c.product.size, target) ?? 0) - 1) <= SAME).map((c) => c.product.price).sort((a, b) => a - b)
    : [];
  const ceiling = suspectCeiling(usual);

  const byStore = Object.fromEntries(STORE_IDS.map((id) => [id, [] as Match[]])) as Record<StoreId, Match[]>;
  for (const store of STORE_IDS) {
    byStore[store] = found
      .filter((c) => c.product.store === store)
      .flatMap((c) => {
        const { product } = c;
        if (!target) return [{ ...c, off: 0, price: product.price, scaledFrom: undefined as string | undefined }];
        const ratio = sizeRatio(product.size, target);
        if (ratio === undefined || ratio < SCALE_RANGE[0] || ratio > SCALE_RANGE[1]) return [];
        if (Math.abs(ratio - 1) <= SAME) return [{ ...c, off: 0, price: product.price, scaledFrom: undefined }];
        return [{ ...c, off: Math.abs(Math.log(ratio)), price: product.price / ratio, scaledFrom: formatSize(product.size!) }];
      })
      .map((c) => ({ ...c, suspect: c.price <= ceiling }))
      .sort((a, b) => Number(a.suspect) - Number(b.suspect) || a.off - b.off || a.trailing - b.trailing || a.price - b.price)
      .slice(0, PER_STORE)
      .map(({ product, price, scaledFrom, suspect }) => ({ product, price: Math.round(price * 100) / 100, scaledFrom, suspect }));
  }
  return { target, byStore };
}
