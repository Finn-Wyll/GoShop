import { around, blocks, CENTS, distance, fits, height, inPageOrder, isPack, median, middle, says, tidy, type Deal } from "./deals";
import { parseSize } from "../../size";
import type { Area } from "../../types";
import { surePairs } from "./pair";
import type { TextBox } from "./read";

/**
 * Checkers and Pick n Pay print each special in a box of its own: "2 FOR" on
 * top, the price under it, and the product just outside. Prices in whole rands
 * carry an R, and cents are always small and raised.
 */
export type BoxedStore = "checkers" | "pnp";

/** How far a name can be from its price, and by how much a pairing has to beat any other, in lines of print. */
const REACH = 3.5;
const SURE_BY = 0.8;

interface Priced {
  box: TextBox;
  price: number;
  buy: number;
  card: boolean;
  /** Everything printed as part of the price. */
  area: Area;
  /** A size or "per kg" printed under the cents. */
  unit: string;
  /** Whole rands with no sign of being for one pack. Most likely a "2 FOR" that was missed. */
  doubtful?: boolean;
}

/** Print too small to trust: at this height "430 g" and "450 g" look the same. */
const LEGIBLE = 0.0098;
const NOT_A_LABEL = /sh\w{1,3}t.{0,3}shopper|shopper.?price|^(?:regular)?pr[il]ce$|^buy|^any\s?[\dz]|^\d\s?for$|^save|^from$|^only$|deals$|^\W?\d?per$|customer|as ?seen|stand ?to|^to ?win|^participat|^product$|^each$|^per ?(?:kg|pack)$|^R$|warranty|^\W*[\d.,\W]*$/i;

/** "BUY ANY 3", "2 FOR". The reader takes a tight 2 for a Z. */
function countIn(text: string): number | null {
  const m = /^(?:BUY\s*)?(?:ANY\s*)?([2-9Z])\s*(?:FOR)?$/i.exec(text.trim());
  return m && /BUY|ANY|FOR/i.test(text) ? Number(m[1].replace(/z/i, "2")) : null;
}

const digitsOf = (text: string) => /^(\D{0,2})(\d{2,6})$/.exec(text.replace(/[\s.,]/g, ""));
const withCents = (digits: string) => (digits.length > 2 && CENTS.has(digits.slice(-2)) ? Number(digits) / 100 : null);

/** Text whose middle is over or under a price. */
const inColumn = (b: Area, p: Area) => middle(b) > p.x0 - 0.4 * height(p) && middle(b) < p.x1 + 0.4 * height(p);

/**
 * Pick n Pay prints the regular price for the same number of packs above the
 * special. The special has to be a believable cut of it, which catches lost
 * digits, and it has to share out evenly, which catches a misread count.
 */
function pnpPrices(boxes: TextBox[]): Priced[] {
  const regulars = boxes.flatMap((box) => {
    const digits = digitsOf(box.text)?.[2];
    const word = boxes.find((b) => /^(?:regular|r\w{1,2}ular)/i.test(b.text) && b.x1 < box.x0 + 0.005 && box.x0 - b.x1 < 0.05 && Math.abs(b.y0 - box.y0) < 0.015);
    if (!word || !digits || digits.length < 4) return [];
    // A sixth digit is one read twice: "119990" is 119.99.
    const sure = digits.length < 6;
    return [{ box, word, sure, cents: Number(digits.slice(0, 5)) }];
  });
  const isRegular = new Set(regulars.map((r) => r.box));

  return boxes.flatMap((box): Priced[] => {
    const digits = digitsOf(box.text)?.[2];
    if (!digits || digits.length > 5 || isRegular.has(box)) return [];
    const h = height(box);
    const tag = boxes.find((b) => /^buy/i.test(b.text) && inColumn(b, box) && b.y1 < box.y0 + 0.35 * h && box.y0 - b.y1 < 0.4 * h);
    const regular = regulars.find((r) => r.box.y1 < box.y0 + 0.2 * h && box.y0 - r.box.y1 < (tag ? 1 : 0.6) * h && r.word.x0 < box.x1 && r.box.x1 > box.x0);
    const foot = boxes.find((b) => /shopper/i.test(b.text) && inColumn(b, box) && b.y0 > box.y1 - 0.3 * h && b.y0 < box.y1 + 0.5 * h);
    const beneath = boxes.filter((b) => b !== box && inColumn(b, box) && b.y0 > box.y0 + 0.4 * h && b.y0 < box.y1 + 0.3 * h).map((b) => b.text).join(" ");
    const area = around([box, ...[tag, foot, regular?.box, regular?.word].filter((b) => b !== undefined)]);
    const unit = /per\s?kg/i.test(beneath) ? "per kg" : "";

    if (!regular) {
      // Butchery prices stand alone, always with cents.
      const price = withCents(digits);
      return !tag && !foot && unit && price && fits(box, digits.slice(0, -2)) ? [{ box, price, buy: 1, card: false, area, unit }] : [];
    }
    const buy = tag ? countIn(tag.text) : 1;
    if (!buy || !foot || !(buy === 1 || regular.sure)) return [];
    if (regular.cents % buy || !CENTS.has(String((regular.cents / buy) % 100).padStart(2, "0"))) return [];
    // The last 9 of raised cents is easily lost: "1699" over 169.99.
    const lost = digits.length === 4 && digits.endsWith("9") && fits(box, digits.slice(0, 3)) ? withCents(`${digits}9`) : null;
    const believable = [withCents(digits), lost, digits.length < 4 ? Number(digits) : null].filter((p) => p !== null && p * 100 > regular.cents * 0.4 && p * 100 < regular.cents);
    return believable.length === 1 ? [{ box, price: believable[0]!, buy, card: true, area, unit }] : [];
  });
}

function checkersPrices(boxes: TextBox[]): Priced[] {
  return boxes.flatMap((box): Priced[] => {
    const [, before, digits] = digitsOf(box.text) ?? [];
    if (!digits) return [];
    const h = height(box);
    const over = boxes.filter((b) => b !== box && inColumn(b, box) && b.y1 < box.y0 + 0.4 * h && box.y0 - b.y1 < 0.8 * h);
    const under = boxes.filter((b) => b !== box && middle(b) > box.x0 + 0.4 * (box.x1 - box.x0) && b.x1 < box.x1 + 0.3 * h && b.y0 > box.y0 + 0.4 * h && b.y1 < box.y1 + 0.1 * h);
    const tag = over.find((b) => /^(?:buy|any)|for$/i.test(b.text));
    const save = over.find((b) => /^save/i.test(b.text));
    const small = under.filter((b) => height(b) > LEGIBLE && b.score > 0.9).map((b) => b.text).join(" ");
    const area = around([box, ...[tag, save].filter((b) => b !== undefined), ...under]);
    // "From" is the lowest of several prices, and under a bare "SAVE" is the saving itself.
    if (over.some((b) => /^from$|save\W*$/i.test(b.text)) || /save/i.test(tag?.text ?? "")) return [];
    const buy = tag ? countIn(tag.text) : 1;
    if (!buy) return [];

    const whole = /R$/i.test(before);
    const price = whole ? Number(digits) : withCents(digits);
    const right = whole ? fits(box, digits, 0.62) : fits(box, digits.slice(0, -2));
    return price && right && digits.length < (whole ? 4 : 6) ? [{ box, price, buy, card: !!save, area, unit: small, doubtful: whole && buy === 1 && !(save && box.y0 - save.y1 < 0.15 * h) }] : [];
  });
}

/** Puts back spaces between words and sizes, which this small print loses. */
const spaced = (name: string) =>
  tidy(
    name
      .replace(/\bPn\s?P\s?(?=no ?name)/gi, "PnP ")
      .replace(/no ?name\W{0,2}(?=[A-Z\d ])/g, "no name ")
      .replace(/([a-z&])(\d)/g, "$1 $2")
      .replace(/(\d)([A-Z][a-z])/g, "$1 $2")
      .replace(/(\d,\d)(?=$|\s)/, "$1 L")
      .replace(/(\d(?:g|kg|ml|s))or(?=\s|\d|[A-Z])/g, "$1 or ")
      .replace(/(\d+)\s?per pack/i, "$1 pack")
      .replace(/(?:\b|(?<=[a-z]))lce(?= )/g, " Ice"),
  )
    .replace(/\bPn ?P ?(?=[A-Za-z])/g, "PnP ")
    .replace(/(\d)(?=Litre)/gi, "$1 ")
    .replace(/([a-z]{2})\s?&\s?(?=[A-Z][a-z])/g, "$1 & ")
    .replace(/\b0nly\b/, "Only")
    .replace(/(\d ?m?l) per pack$/i, "$1")
    .replace(/\s*\b(?:Each|Only)$/i, "")
    .replace(/\s+/g, " ");

export function parseBoxedPage(boxes: TextBox[], store: BoxedStore): Deal[] {
  const lines = boxes.filter((b) => b.text !== "?" && height(b) < 0.02);
  if (!lines.length) return [];
  const priced = store === "pnp" ? pnpPrices(boxes) : checkersPrices(boxes);
  const isHeading = (b: TextBox) => /^regular$/i.test(b.text) && lines.some((o) => /^pr\w{3}$/i.test(o.text) && Math.abs(o.x0 - b.x0) < 0.006 && o.y0 > b.y0 && o.y0 - b.y0 < 0.012);
  const printed = lines.filter((b) => !isHeading(b) && !NOT_A_LABEL.test(b.text) && height(b) > 0.0075 && b.score > 0.8 && !priced.some((p) => p.area.x0 < middle(b) && middle(b) < p.area.x1 && p.area.y0 < b.y0 && b.y1 < p.area.y1 + 0.002));
  const labels = blocks(printed).filter((block) => !isPack(block));
  const print = median(lines.map(height));

  // Prices that could not be read still own the name beside them.
  const unread = store === "pnp" ? boxes.filter((b) => /shopper/i.test(b.text) && !priced.some((p) => b.x0 >= p.area.x0 && b.x1 <= p.area.x1 && b.y0 >= p.area.y0 && b.y1 <= p.area.y1)).map((b) => ({ ...b, y0: b.y0 - 0.07 })) : [];
  const places = labels.map(around);
  // Print without a size is mostly on the pack itself.
  const vague = labels.map((label) => (parseSize(spaced(label.map((b) => b.text).join(" "))) || label.some((b) => /per\s?kg/i.test(b.text)) ? 0 : 1));
  const far = (area: Area, place: Area) => {
    const gap = distance(area, place) / print + (place.y0 > area.y1 - 0.01 ? 0 : 0.5);
    return gap > REACH ? Infinity : gap;
  };
  const beneath = (box: Area, place: Area) => {
    const h = height(box);
    const near = place.y0 > box.y1 - 0.35 * h && place.y0 < box.y1 + Math.max(1.2 * print, 0.9 * h) && Math.abs(middle(place) - middle(box)) < 0.6 * h;
    return near ? Math.abs(middle(place) - middle(box)) / print : Infinity;
  };
  // Checkers always prints the product right under its price, centred.
  const cost = [
    ...priced.map((p) => places.map((place, i) => (store === "pnp" ? far(p.area, place) + (p.unit ? 0 : vague[i]) : beneath(p.box, place)))),
    ...unread.map((area) => places.map((place, i) => far(area, place) + vague[i])),
  ];

  return (labels.length ? surePairs(cost, REACH, SURE_BY) : [])
    .flatMap(([row, col]): Deal[] => {
      const p = priced[row];
      if (!p) return [];
      const [label, place] = [labels[col], places[col]];
      const text = spaced(label.map((b) => b.text).join(" "));
      const perKg = /per\s?kg/i.test(`${p.unit} ${text}`);
      const size = !perKg && !parseSize(text) && /\d/.test(p.unit) ? p.unit.replace(/^(\d+) per pack$/i, "$1 pack") : "";
      const name = [text.replace(/\s*per\s?kg$/i, ""), size].filter(Boolean).join(" ");
      if (!says(name).length || !(perKg || parseSize(name))) return [];
      if (p.doubtful && !perKg) return [];
      return [{ name, price: p.price, buy: p.buy, perKg, card: p.card, at: around([p.area, place]) }];
    })
    .sort(inPageOrder);
}
