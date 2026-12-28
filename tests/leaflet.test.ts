import { describe, expect, it } from "vitest";
import { matchProducts } from "@/lib/match";
import { alike, currentDeals, toProduct, type DatedDeal } from "@/lib/sources/leaflet";
import { parseDates, parsePage, type Deal, type Page } from "@/lib/sources/leaflet/deals";
import { joinCents, type TextBox } from "@/lib/sources/leaflet/read";
import { parseRegion } from "@/lib/sources/leaflet/site";

const PRINT = 0.012;
/** A label's lines, one under the other, in the leaflet's small print. */
const label = (x: number, y: number, ...lines: string[]): TextBox[] =>
  lines.map((text, i) => ({ text, x0: x, x1: x + text.length * 0.006, y0: y + i * PRINT, y1: y + (i + 1) * PRINT, score: 1 }));
/** A price, `digits` wide enough for that many digits. */
const price = (x: number, y: number, text: string, digits = text.length): TextBox => ({ text, x0: x, x1: x + 0.04 * ({ 3: 1.4, 4: 1.85, 5: 2.3 }[digits] ?? 1), y0: y, y1: y + 0.04, score: 1 });
const small = (x: number, y: number, text: string): TextBox => ({ text, x0: x, x1: x + 0.02, y0: y, y1: y + 0.01, score: 1 });

describe("parseDates", () => {
  it.each([
    ["Specials available at SPAR town stores in KwaZulu-Natal from 28 December 2026, up to and including 3 January 2027,while stocks last.", "2026-12-28", "2027-01-03"],
    ["Specialsavailablefrom28December2026uptoandincluding3January2027atselectedSPARstores", "2026-12-28", "2027-01-03"],
    ["Capefiom7Decemberup toand lncluding 27December2026whilestockslast.", "2026-12-07", "2026-12-27"],
    ["from 28 December up to and including 3 January 2027", "2026-12-28", "2027-01-03"],
    ["Campaign valid 7 DEC 2026 - 17 JAN 2027 Specials from 28 December 2026 up to and including 3 January 2027", "2026-12-28", "2027-01-03"],
  ])("reads %s", (text, from, to) => expect(parseDates(text)).toEqual({ from, to }));

  it("does not take a campaign for the specials", () => {
    expect(parseDates("Campaignvad7DEC2026-17JAN2027")).toEqual({ from: null, to: null });
    expect(parseDates("70 g x 5 packs, 2 kg")).toEqual({ from: null, to: null });
  });
});

describe("parsePage", () => {
  const read = (...boxes: TextBox[]) => parsePage(boxes).deals;

  it("pairs each price with the label beside it", () => {
    const deals = read(
      ...label(0.1, 0.1, "Tastic", "White Rice", "Long Grain", "2 kg"), price(0.1, 0.16, "3499"), small(0.12, 0.2, "each"), small(0.12, 0.212, "Save R10"),
      ...label(0.5, 0.1, "SPAR", "Potatoes", "2 kg"), price(0.5, 0.15, "2999"),
    );
    expect(deals).toMatchObject([
      { name: "Tastic White Rice Long Grain 2 kg", price: 34.99, buy: 1, perKg: false, card: true },
      { name: "SPAR Potatoes 2 kg", price: 29.99, buy: 1, perKg: false, card: false },
    ]);
    // The ring drawn on the picture goes around both.
    expect(deals[1].at).toMatchObject({ x0: 0.5, y0: 0.1, y1: 0.19 });
  });

  it("notes multi-buys and prices per kg, and leaves out combos", () => {
    const beside = (y: number, ...tag: string[]) => tag.map((t, i) => small(0.08, y + i * 0.012, t));
    expect(read(...label(0.1, 0.1, "Pasta Grande", "Macaroni", "500 g"), price(0.1, 0.15, "3000"), ...beside(0.15, "BUY", "ANY", "2", "FOR"))[0]).toMatchObject({ price: 30, buy: 2 });
    expect(read(...label(0.1, 0.1, "Pork Roast", "Assorted"), price(0.1, 0.13, "7299"), small(0.12, 0.17, "perkg"))[0]).toMatchObject({ price: 72.99, perKg: true });
    expect(read(...label(0.1, 0.1, "Rice 2 kg,", "Maize Meal", "2.5 kg"), price(0.1, 0.15, "8000"), ...beside(0.15, "BUY", "ALL", "FOR"))).toEqual([]);
    expect(read(...label(0.1, 0.1, "Rice 2 kg,", "Maize Meal", "2.5 kg"), price(0.1, 0.15, "8000"), small(0.12, 0.19, "per combo"))).toEqual([]);
  });

  it("leaves out what it can't read clearly", () => {
    const chips = label(0.1, 0.1, "McCain", "Frozen Chips", "1 kg");
    expect(read(...chips, price(0.1, 0.15, "499", 4))).toEqual([]); // four digits wide, so one was lost
    expect(read(...chips, price(0.1, 0.15, "4966"))).toEqual([]); // no shelf price ends in 66
    expect(read(...chips, price(0.1, 0.15, "3000"), small(0.08, 0.15, "BUY"), small(0.08, 0.162, "ANY"))).toEqual([]); // buy how many?
    expect(read(...chips, price(0.1, 0.15, "1450", 5))).toEqual([]); // 145.00 with a zero lost
    expect(read(...chips, price(0.1, 0.15, "3000"))).toEqual([]); // whole rands, so for more than one, but no tag was read
    expect(read(...chips, price(0.1, 0.15, "4999"), { ...small(0.08, 0.15, "?"), y1: 0.18 })).toEqual([]); // a tag that could not be read
    expect(read(...label(0.1, 0.1, "FROZEN CHIPS", "SKINNY CUT", "1 kg"), price(0.1, 0.15, "4999"))).toEqual([]); // text on the pack
  });

  it("joins a label whose middle line was hidden", () => {
    const [brand, , size] = label(0.1, 0.1, "Coca-Cola Drink", "Original", "Less Sugar 2 litre");
    expect(read(brand, size, price(0.1, 0.15, "2499"), ...label(0.6, 0.1, "Potatoes", "2 kg"))[0].name).toBe("Coca-Cola Drink Less Sugar 2 litre");
  });

  it("keeps brand names whole while putting spaces back", () => {
    expect(read(...label(0.1, 0.1, "McCain", "CrinkleCutorSkinny", "1 kg"), price(0.1, 0.15, "4999"))[0].name).toBe("McCain Crinkle Cut or Skinny 1 kg");
  });
});

it("joins raised cents to their rands, and leaves neighbours alone", () => {
  const line = { x0: 0, y0: 200, x1: 90, y1: 212 };
  const rand = { x0: 100, y0: 100, x1: 160, y1: 160 };
  const cents = { x0: 158, y0: 100, x1: 195, y1: 132 };
  const next = { x0: 400, y0: 100, x1: 460, y1: 160 };
  expect(joinCents([line, line, line, rand, cents, next])).toEqual([line, line, line, { x0: 100, y0: 100, x1: 195, y1: 160 }, next]);
});

describe("currentDeals", () => {
  const deal: Deal = { name: "Rice 2 kg", price: 34.99, buy: 1, perKg: false, card: false, at: { x0: 0, y0: 0, x1: 1, y1: 1 } };
  const page = (from: string | null, to: string | null): Page => ({ deals: [deal], from, to });
  const on = (day: string, ...pages: Page[]) => currentDeals({ store: "spar" }, pages.map((p, i) => ({ file: `${i}.jpg`, url: `https://x.example/${i}.jpg`, page: p })), day).length;

  it("only uses specials that are on today", () => {
    const week = page("2026-12-28", "2027-01-03");
    expect(on("2026-12-27", week)).toBe(0);
    expect(on("2026-12-28", week)).toBe(1);
    expect(on("2027-01-03", week)).toBe(1);
    expect(on("2027-01-04", week)).toBe(0);
  });
  it("goes by the dates the site gives, when the page has none", () => {
    const pages = [{ file: "a.jpg", url: "https://x.example/a.jpg", page: page(null, null) }];
    const deals = (day: string) => currentDeals({ store: "pnp", from: "2026-12-28", to: "2027-01-03" }, pages, day);
    expect(deals("2027-01-03")).toMatchObject([{ store: "pnp", until: "2027-01-03", image: "https://x.example/a.jpg" }]);
    expect(deals("2027-01-04")).toEqual([]);
  });
  it("lends a leaflet's dates to pages without any, and drops leaflets with none", () => {
    expect(on("2026-12-30", page(null, null), page("2026-12-28", "2027-01-03"))).toBe(2);
    expect(on("2026-12-30", page(null, null))).toBe(0);
  });
});

it("spots the same special in two leaflets", () => {
  expect(alike("SPAR Corned Meat 300g", "SPAR Comed Meat 300 g")).toBe(true);
  expect(alike("Rhodes Butter Beans 410g", "Rhodes Chakalaka Hot & Spicy 400g")).toBe(false);
});

describe("leaflet prices in a comparison", () => {
  const dated = (d: Partial<DatedDeal> & { name: string; price: number }) => toProduct({ buy: 1, perKg: false, card: false, store: "spar", file: "a.jpg", image: "https://x.example/a.jpg", at: { x0: 0.1, y0: 0.2, x1: 0.3, y1: 0.4 }, until: "2027-01-03", ...d }, 0);

  it("keeps what a multi-buy costs together", () => {
    expect(dated({ name: "Macaroni 500 g", price: 30, buy: 2, card: true })).toMatchObject({ price: 30, buy: 2, note: "Needs a SPAR Rewards card." });
  });
  it("keeps the picture it was read from, and names the right card", () => {
    expect(dated({ name: "Macaroni 500 g", price: 30, card: true, store: "pnp" })).toMatchObject({ store: "pnp", note: "Needs a Smart Shopper card.", leaflet: { image: "https://x.example/a.jpg", at: { x0: 0.1, y0: 0.2 } } });
  });
  it("matches past the alternatives in a label", () => {
    const beans = dated({ name: "Koo Baked Beans in Tomato or Chilli Sauce 400g", price: 14.99 });
    expect(matchProducts("baked beans", [beans]).byStore.spar).toHaveLength(1);
  });
  it("finds a special by any of the names it is printed under", () => {
    const drink = dated({ name: "Appletiser or Grapetiser Sparkling Flavoured Drink 1.25 litre Assorted", price: 75, buy: 2 });
    const buns = dated({ name: "SPAR Bakery Brown or White Hot Dog Rolls or Hamburger Buns 6s Assorted", price: 36, buy: 2 });
    const beans = dated({ name: "Koo Baked Beans in Tomato or Chilli Sauce 400g", price: 15 });
    const found = (text: string) => matchProducts(text, [drink, buns, beans]).byStore.spar.map((m) => m.product);
    expect(found("appletiser 1.25l")).toEqual([drink]);
    expect(found("grapetiser 1.25l")).toEqual([drink]);
    expect(found("hot dog rolls")).toEqual([buns]);
    expect(found("hamburger buns")).toEqual([buns]);
    expect(found("chilli sauce")).toEqual([]);
  });
  it("multiplies a price per kg, and never divides it", () => {
    const mince = dated({ name: "Bulk Lean Beef Mince", price: 119.99, perKg: true });
    const spar = (text: string) => matchProducts(text, [mince]).byStore.spar[0];
    expect(spar("mince")).toMatchObject({ price: 119.99, otherSize: undefined });
    expect(spar("mince 2kg")).toMatchObject({ price: 239.98, otherSize: undefined });
    expect(spar("mince 500g")).toMatchObject({ price: 119.99, otherSize: "1 kg", double: true });
  });
});

it("finds the leaflets in SPAR's page data", () => {
  const flat = [{ _1: 2 }, "leaflet_groups", [3], { _4: 5, _6: 7 }, "title", "SPAR", "leaflets", [8], { _9: 10 }, "leaflet_items", [11, 14], { _12: 13 }, "url", "https://media.example/SWC_1_pg1.jpg", { _12: 15 }, "https://media.example/../evil"];
  const html = `<script>x.streamController.enqueue(${JSON.stringify(`${JSON.stringify(flat)}\n`)})</script>`;
  expect(parseRegion(html)).toEqual([{ type: "SPAR", leaflets: [["SWC_1_pg1.jpg"]], small: 0 }]);
  const wide = [...flat, "width", 853];
  wide[11] = { _12: 13, [`_${flat.length}`]: flat.length + 1 };
  expect(parseRegion(`<script>x.streamController.enqueue(${JSON.stringify(JSON.stringify(wide))})</script>`)).toEqual([{ type: "SPAR", leaflets: [], small: 1 }]);
  expect(() => parseRegion("<html></html>")).toThrow("format changed");
});
