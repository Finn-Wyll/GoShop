import { catalogSize, findCatalogItem, words } from "./catalog";
import { formatSize, parseSize, sizeRatio, stripSize } from "./size";
import type { RawProduct, Size, StoreId } from "./types";
import { NO_SIZE, STORE_IDS } from "./types";

export interface Match {
  product: RawProduct;
  /** What it costs at the till. Goods sold by weight are multiplied up to the kilograms wanted, never divided down. */
  price: number;
  /** The pack's own size, when it is too different to compare. */
  otherSize?: string;
  double?: boolean;
  loose?: boolean;
  /** Far below everything similar, so more likely an old listing than a bargain. */
  suspect: boolean;
}

const SAME = 0.03;
/** Close enough to compare as it is: "Avg 900 g" beside 1 kg. */
const NEAR = 0.15;
/** Packs between these multiples of the wanted size are offered as another choice. */
const OFFER_RANGE = [0.3, 2.6] as const;
/** Further off than that, a pack is offered only when the store has nothing closer. */
const LAST_RESORT = [0.2, 10] as const;
const PER_STORE_FAR = 2;
/** "Flavoured drink" is what a cooldrink is called, not a hint that it is something else. */
const NOT_THE_PRODUCT = /flavou?r(?!ed (?:soft |sparkling )?drink)|scented|x \d{2}\b/i;
/** Tuna in jelly for cats is neither tuna nor jelly. */
const FOR_PETS = /\b(?:cats?|kittens?|pupp(?:y|ies)|(?<!hot )dogs?|pet food|(?:posh|fresh) pets?)\b/i;
const PER_STORE = 6;
/** Deals and double packs sort last, so these many are kept as well. */
const EXTRAS = 2;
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

/** A shop's own site knows its price better than a site that copies it. */
const secondHand = (p: RawProduct) => Number(p.origin === "pricey");
/** The same words in any order: "Milk 2 L Full Cream" is "Full Cream Milk 2 L". */
const sameName = (p: RawProduct) => `${p.store} ${words(stripSize(p.name)).sort().join(" ")} ${p.size ? formatSize(p.size) : ""}`;

/** Leaves out what a copying site says about a product the shop itself lists. */
function firstHand(products: RawProduct[]): RawProduct[] {
  const listed = new Set(products.filter((p) => p.origin === "shop").map(sameName));
  return listed.size ? products.filter((p) => p.origin !== "pricey" || !listed.has(sameName(p))) : products;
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
      .filter((p) => !FOR_PETS.test(p.name) && [p.name, p.plainName ?? p.name].some((name) => staple.must.every((re) => re.test(name)) && !staple.not?.test(name)))
      .map((product) => ({ product, trailing: 0 }));
  }
  const wanted = words(stripSize(text));
  if (!wanted.length) return [];
  return products.flatMap((product) => {
    if (NOT_THE_PRODUCT.test(product.name) && !NOT_THE_PRODUCT.test(text)) return [];
    // A leaflet prints "Appletiser or Grapetiser 1.25 L" under one price, so either one has to find it.
    const trailing = [product.plainName ?? product.name, product.name.replace(/\([^)]*\)?|\bassorted\b/gi, "")].flatMap((name) => {
      const has = words(stripSize(name));
      if (!wanted.every((w) => has.includes(w))) return [];
      // What a product comes in is not the product: "Beans in Tomato Sauce" is no sauce.
      const inside = has.indexOf("in");
      if (inside > 0 && wanted.every((w) => has.indexOf(w) > inside)) return [];
      return [has.length - 1 - Math.max(...wanted.map((w) => has.lastIndexOf(w)))];
    });
    return trailing.length ? [{ product, trailing: Math.min(...trailing) }] : [];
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

/** Sorts after every known size. */
const UNKNOWN = 99;

/** How a product compares with the size wanted, or null when it is too far off to offer. */
function fitTo(target: Size, product: RawProduct): { price: number; off: number; otherSize?: string; double?: boolean; far?: boolean } | null {
  const ratio = sizeRatio(product.size, target);
  if (!product.size && !product.buy) return { price: product.price, off: UNKNOWN, otherSize: NO_SIZE };
  if (ratio === undefined) return null;
  // Meat by the kilogram: two kilograms cost twice the price. Less than one is left as another size.
  if (product.perKg && ratio <= 1 + SAME) return { price: Math.round(product.price * Math.max(1, sizeRatio(target, product.size!)!) * 100) / 100, off: 0 };
  if (ratio < LAST_RESORT[0] || ratio > LAST_RESORT[1]) return null;
  if (ratio < OFFER_RANGE[0] || ratio > OFFER_RANGE[1]) return { price: product.price, off: Math.abs(Math.log(ratio)), otherSize: formatSize(product.size!), far: true };
  const apart = Math.abs(ratio - 1);
  if (apart <= NEAR) return { price: product.price, off: apart <= SAME ? 0 : apart };
  return { price: product.price, off: Math.abs(Math.log(ratio)), otherSize: formatSize(product.size!), double: (!product.buy && Math.abs(ratio - 2) <= 2 * SAME) || undefined };
}

export function matchProducts(text: string, products: RawProduct[]) {
  const staple = findCatalogItem(text);
  const found = candidates(text, firstHand(products));
  const target = staple ? catalogSize(staple) : (parseSize(text) ?? commonSize(found));

  const usual = target
    ? found.filter((c) => !c.product.buy && Math.abs((sizeRatio(c.product.size, target) ?? 0) - 1) <= SAME).map((c) => c.product.price).sort((a, b) => a - b)
    : [];
  const ceiling = suspectCeiling(usual);

  const byStore = Object.fromEntries(STORE_IDS.map((id) => [id, [] as Match[]])) as Record<StoreId, Match[]>;
  for (const store of STORE_IDS) {
    const matches = found.filter((c) => c.product.store === store).flatMap(({ product, trailing }) => {
      const fit = target ? fitTo(target, product) : { price: product.price, off: 0 };
      return fit ? [{ product, trailing, otherSize: undefined, double: undefined, far: undefined, ...fit }] : [];
    });
    const closest = Math.min(...matches.map((m) => m.trailing));
    const sized = matches.some((m) => m.off < UNKNOWN);
    const near = matches.some((m) => !m.far && m.off < UNKNOWN);
    let far = 0;
    let deals = 0;
    let doubles = 0;
    byStore[store] = matches
      // One without a size only helps when there is nothing better, and only if it is the product itself.
      .filter((m) => m.off < UNKNOWN || (!sized && !m.trailing))
      .map((m) => ({ ...m, loose: m.trailing > closest || undefined, suspect: m.product.origin !== "shop" && (!m.otherSize || !!m.double) && m.price <= ceiling * (m.double ? 2 : 1) * (m.product.buy ?? 1) }))
      .sort((a, b) =>
        Number(a.suspect) - Number(b.suspect) || Number(!!a.otherSize) - Number(!!b.otherSize) || Number(!!a.product.buy) - Number(!!b.product.buy) ||
        a.off - b.off || a.trailing - b.trailing || secondHand(a.product) - secondHand(b.product) || a.price - b.price)
      .filter((m, i) => i < PER_STORE || (m.product.buy && !m.otherSize ? deals++ < EXTRAS : m.double && doubles++ < EXTRAS))
      .filter((m) => !m.far || (!near && !m.trailing && far++ < PER_STORE_FAR))
      .map(({ product, price, otherSize, double, loose, suspect }) => ({ product, price, otherSize, double, loose, suspect }));
  }
  return { target, byStore };
}
