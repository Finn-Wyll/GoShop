import { describe, expect, it } from "vitest";
import { parseBoxedPage } from "@/lib/sources/leaflet/boxed";
import { parseBranch, parseLeaflet } from "@/lib/sources/leaflet/catalogue";
import { surePairs } from "@/lib/sources/leaflet/pair";
import type { TextBox } from "@/lib/sources/leaflet/read";

const box = (text: string, x0: number, y0: number, w: number, h: number): TextBox => ({ text, x0, y0, x1: x0 + w, y1: y0 + h, score: 1 });
const label = (x: number, y: number, ...lines: string[]) => lines.map((t, i) => box(t, x - t.length * 0.003, y + i * 0.01, t.length * 0.006, 0.011));

describe("Pick n Pay boxes", () => {
  /** A price box as printed: regular price, "BUY ANY 2", the special, and the card line. */
  const special = (x: number, y: number, regular: string, price: string, tag?: string, foot = "SMARTSHOPPER PRICE") => [
    box("Regular", x, y, 0.03, 0.009), box("Price", x, y + 0.008, 0.024, 0.009), box(regular, x + 0.045, y - 0.003, 0.05, 0.022),
    ...(tag ? [box(tag, x + 0.01, y + 0.024, 0.07, 0.013)] : []),
    box(price, x + 0.005, y + (tag ? 0.034 : 0.022), price.length > 3 ? 0.08 : 0.07, 0.042),
    ...(foot ? [box(foot, x, y + (tag ? 0.077 : 0.065), 0.08, 0.01)] : []),
  ];
  const read = (...boxes: TextBox[]) => parseBoxedPage(boxes, "pnp").map(({ name, price, buy, card }) => ({ name, price, buy, card }));
  const eggs = label(0.24, 0.2, "PnPnonameLargeEggs30s");

  it("takes the special, not the regular price", () => {
    expect(read(...special(0.2, 0.1, "7999", "6999"), ...eggs)).toEqual([{ name: "PnP no name Large Eggs 30s", price: 69.99, buy: 1, card: true }]);
    expect(read(...special(0.2, 0.1, "7999", '"60'), ...label(0.24, 0.2, "Stork Spread500g"))).toEqual([{ name: "Stork Spread 500 g".replace("500 g", "500g"), price: 60, buy: 1, card: true }]);
  });
  it("reads how many to buy", () => {
    expect(read(...special(0.2, 0.1, "16796", "100", "BUYANY4"), ...label(0.24, 0.21, "Red Viennas 500g"))).toMatchObject([{ price: 100, buy: 4 }]);
    // 167.96 can't be three equal packs, so the count was misread.
    expect(read(...special(0.2, 0.1, "16796", "100", "BUYANY3"), ...label(0.24, 0.21, "Red Viennas 500g"))).toEqual([]);
    expect(read(...special(0.2, 0.1, "22998", "17999", "BUYBOTH"), ...label(0.24, 0.21, "Braai 2kg"))).toEqual([]);
  });
  it("leaves out a price that lost a digit", () => {
    expect(read(...special(0.2, 0.1, "8999", "699"), ...eggs)).toEqual([]);
    expect(read(...special(0.2, 0.1, "7999", "999"), ...eggs)).toEqual([]);
  });
  it("does not give a product the price next door", () => {
    // The nearer price could not be read, so its product stays without one.
    const unread = special(0.2, 0.1, "7999", "?").filter((b) => b.text !== "?");
    expect(read(...unread, ...eggs, ...special(0.34, 0.12, "5999", "4999"))).toEqual([]);
  });
});

describe("Checkers boxes", () => {
  const read = (...boxes: TextBox[]) => parseBoxedPage(boxes, "checkers").map(({ name, price, buy, card, perKg }) => ({ name, price, buy, card, perKg }));
  const chips = label(0.25, 0.165, "Lay's Potato Chips", "120g");
  const r60 = box("R60", 0.205, 0.12, 0.09, 0.045);

  it("reads multi-buys, and the size under the cents", () => {
    expect(read(box("SAVE26%", 0.21, 0.09, 0.08, 0.014), box("ANY3FOR", 0.21, 0.105, 0.08, 0.015), r60, ...chips)).toEqual([{ name: "Lay's Potato Chips 120g", price: 60, buy: 3, card: true, perKg: false }]);
    expect(read(box("13999", 0.2, 0.12, 0.118, 0.045), box("750g", 0.29, 0.147, 0.027, 0.012), ...label(0.26, 0.166, "Loin Rib Rack"))).toMatchObject([{ name: "Loin Rib Rack 750g", price: 139.99 }]);
    expect(read(r60, ...label(0.25, 0.165, "Beef Wors per kg"))).toMatchObject([{ name: "Beef Wors", price: 60, perKg: true }]);
  });
  it("leaves out savings, combos, lowest prices and doubtful whole rands", () => {
    const over = (text: string) => read(box(text, 0.21, 0.105, 0.08, 0.015), r60, ...chips);
    for (const text of ["SAVE", "BOTHFOR", "FROM", "BUYANY2&"]) expect(over(text)).toEqual([]);
    expect(read(r60, ...chips)).toEqual([]);
  });
});

describe("surePairs", () => {
  it("finds the best fit for the whole page", () => {
    // Both rows like the first column best, but only the first has nothing else.
    expect(surePairs([[1, Infinity], [0.9, 2]], 5, 0.5)).toEqual([[0, 0], [1, 1]]);
  });
  it("drops pairs that could as well go the other way", () => {
    expect(surePairs([[1, 1.1], [1, 1]], 5, 0.5)).toEqual([]);
    expect(surePairs([[9]], 5, 0.5)).toEqual([]);
    expect(surePairs([], 5, 0.5)).toEqual([]);
  });
});

describe("My Catalogue pages", () => {
  const link = (id: number, dates: string) => `<a class="x" href="https://my-catalogue.co.za/checkers-specials/catalogue-${id}-0" title="Checkers catalogue  - ${dates}.">`;
  it("lists this week's leaflets once, without the long ones", () => {
    const html = link(1, "28/12/2026 - 03/01/2027") + link(1, "28/12/2026 - 03/01/2027") + link(2, "03/11/2026 - 03/01/2027") + link(3, "21/12/2026 - 27/12/2026");
    expect(parseBranch(html, "2026-12-28")).toEqual([{ url: "https://my-catalogue.co.za/checkers-specials/catalogue-1-0", from: "2026-12-28", to: "2027-01-03" }]);
  });
  it("finds the page pictures and nothing from elsewhere", () => {
    const img = (host: string) => `<img\n id="page_1"\n class="leaflet-pages"\n src="https://${host}/public/gimg/3/2/32-900-100000.jpg"\n alt="">`;
    expect(parseLeaflet(img("my-catalogue.co.za") + img("evil.example"))).toEqual([{ file: "32-900-100000.jpg", url: "https://my-catalogue.co.za/public/gimg/3/2/32-900-100000.jpg" }]);
  });
});
