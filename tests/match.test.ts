import { describe, expect, it, vi } from "vitest";
import { matchProducts } from "@/lib/match";
import { parseSize } from "@/lib/size";
import { parsePricey, searchPricey } from "@/lib/sources/pricey";
import type { RawProduct, StoreId } from "@/lib/types";

const p = (store: StoreId, name: string, price: number): RawProduct => ({
  id: `${store}-${name}`, store, name, price, size: parseSize(name), origin: "pricey",
});
const names = (r: ReturnType<typeof matchProducts>, s: StoreId) => r.byStore[s].map((m) => m.product.name);

describe("matchProducts", () => {
  it("picks the cheapest staple at the right size, not lookalikes", () => {
    const r = matchProducts("white bread", [
      p("checkers", "White Hamburger Roll Single", 2),
      p("checkers", "Blue Ribbon White Bread 700g", 18.99),
      p("checkers", "Albany Superior White Bread 700g", 17.99),
      p("checkers", "Albany Low GI White Bread 700g", 15),
    ]);
    expect(names(r, "checkers")).toEqual(["Albany Superior White Bread 700g", "Blue Ribbon White Bread 700g"]);
  });

  it("keeps the till price of a different pack, and says which size it is", () => {
    const [m] = matchProducts("eggs 18 pack", [p("checkers", "Checkers Housebrand Large Eggs 30 Pack", 79.99)]).byStore.checkers;
    expect(m).toMatchObject({ price: 79.99, otherSize: "30 pack" });
  });

  it("offers a product without a size only when there is nothing better", () => {
    const beef = p("pnp", "PnP Beef Mince", 145.99);
    expect(matchProducts("mince", [beef]).byStore.pnp).toMatchObject([{ price: 145.99, otherSize: "size not given" }]);
    expect(matchProducts("mince", [beef, p("pnp", "Lean Beef Mince 1kg", 150)]).byStore.pnp).toHaveLength(1);
  });

  it("spots the pack of exactly double the size", () => {
    const r = matchProducts("jasmine rice 1kg", [p("checkers", "Jasmine Rice 1kg", 42), p("checkers", "Jasmine Rice 2kg", 74), p("checkers", "Jasmine Rice 1.5kg", 60)]);
    expect(r.byStore.checkers.map((m) => [m.price, m.double])).toEqual([[42, undefined], [60, undefined], [74, true]]);
  });

  it("takes eggs without a size to be the 30 pack", () => {
    const [m] = matchProducts("eggs", [p("checkers", "Checkers Housebrand Large Eggs 30 Pack", 79.99)]).byStore.checkers;
    expect(m).toMatchObject({ price: 79.99, otherSize: undefined });
  });

  it("compares a pack that is nearly the size wanted as it is", () => {
    const [m] = matchProducts("chicken breast fillets", [p("woolworths", "Skinless Chicken Breast Fillets Avg 900 g", 125.54)]).byStore.woolworths;
    expect(m).toMatchObject({ price: 125.54, otherSize: undefined });
  });

  it("prefers the exact size over a cheaper smaller one", () => {
    const r = matchProducts("tastic rice 2kg", [p("checkers", "Tastic Rice 1kg", 10), p("checkers", "Tastic Rice 2kg", 45)]);
    expect(r.byStore.checkers[0]).toMatchObject({ price: 45, otherSize: undefined });
  });

  it("offers a far bigger pack only when the store has nothing closer, and never one of another order", () => {
    const [big, bag, crumb] = [p("checkers", "Onions 4kg", 66.99), p("checkers", "Onions 2kg", 39.99), p("checkers", "Onions 100g", 9.99)];
    expect(matchProducts("onions", [big, crumb]).byStore.checkers).toMatchObject([{ price: 66.99, otherSize: "4 kg" }]);
    expect(names(matchProducts("onions", [big, bag]), "checkers")).toEqual(["Onions 2kg"]);
    expect(matchProducts("onions", [crumb]).byStore.checkers).toEqual([]);
  });

  it("takes peeled onions for onions, and any bar for bar soap", () => {
    expect(matchProducts("onions", [p("spar", "SPAR freshline Peeled Onions 1 kg", 27.99)]).byStore.spar).toMatchObject([{ price: 27.99, otherSize: undefined }]);
    expect(names(matchProducts("soap", [p("spar", "Lifebuoy Hygiene Bar Soap 175 g", 14)]), "spar")).toHaveLength(1);
    expect(names(matchProducts("tomatoes", [p("woolworths", "Tomato Cone Shaped Corn Snack 1 kg", 39.99)]), "woolworths")).toEqual([]);
  });

  it("puts a price far below its peers last", () => {
    const r = matchProducts("sunflower oil", [
      p("checkers", "Sunfoil Sunflower Oil 2L", 42.99), p("checkers", "Sunfoil Pure Sunflower Seed Oil 2L", 84),
      p("pnp", "Sunfoil Sunflower Oil 2L", 84.99), p("pnp", "No Name Sunflower Oil 2L", 89.99), p("woolworths", "Sunflower Oil 2 L", 87.99),
    ]);
    expect(r.byStore.checkers.map((m) => [m.price, m.suspect])).toEqual([[84, false], [42.99, true]]);
  });

  it("trusts a cheap price that others are close to", () => {
    const r = matchProducts("pasta", [16, 18, 19, 19.99, 34, 36, 39, 39, 42].map((price, i) => p("checkers", `Brand ${i} Spaghetti 500g`, price)));
    expect(r.byStore.checkers[0]).toMatchObject({ price: 16, suspect: false });
  });

  it("uses the size most stores sell when none was typed", () => {
    const r = matchProducts("hummus", [
      p("checkers", "Hummus 200g", 30), p("woolworths", "Hummus 200g", 35), p("pnp", "Hummus 500g", 60), p("pnp", "Hummus 500g dip", 60),
    ]);
    expect(r.target).toEqual({ value: 200, unit: "g" });
  });

  it("puts the product itself ahead of things made with it", () => {
    const r = matchProducts("oreo biscuits 128g", [p("pnp", "Oreo Biscuits Milkshake Mix 128g", 5), p("pnp", "Oreo Original Biscuits 128g", 20)]);
    expect(names(r, "pnp")[0]).toBe("Oreo Original Biscuits 128g");
  });

  it.each([
    ["tuna 170 g", "Posh Pet Tuna in Jelly for Adult Cats 170 g", "Light Meat Tuna Chunks in Brine 170 g"],
    ["hake 500 g", "Cerebos Iodated Table Salt in Shaker 500 g", "Frozen Crumbed Hake Portions 500 g"],
    ["condensed milk", "Condensed Milk Rusks 385 g", "Full Cream Sweetened Condensed Milk 385 g"],
    ["charcoal", "Colgate Slim Soft Charcoal Toothbrush", "Charcoal 4 kg"],
    ["mixed vegetables", "Fresh Pet Frozen Chicken, Rice and Vegetables 900 g", "Frozen Mixed Vegetables 900 g"],
    ["cream cheese", "Melrose Cheddar Flavoured Full Cream Cheese Spread 250 g", "Plain Full Fat Cream Cheese 250 g"],
    ["fresh cream", "Fresh Cream Soup 250 ml", "Pouring Cream 250 ml"],
    ["hot dog rolls", "Dog Rolls 6 pk", "White Hot Dog Rolls 6 pk"],
  ])("finds %s without %s", (wanted, lookalike, real) => {
    expect(names(matchProducts(wanted, [p("woolworths", lookalike, 5), p("woolworths", real, 50)]), "woolworths")).toEqual([real]);
  });
});

it("reads Pricey result cards and skips stores we do not cover", () => {
  const card = (store: string, name: string, price: string, id = "bf708e38-fb12-48a8-a48a-7fd900775489", was = "") =>
    `<p class="font-mono text-[11px] uppercase tracking-widest mb-0.5">${store}<span>✓ Verified</span></p><a class="g" href="/product/${id}"><h3 class="x">${name}</h3></a><p class="t">${price}</p>${was && `<p class="line-through mt-0.5">${was}</p>`}`;
  expect(parsePricey(card("Checkers", "Salt &amp; Vinegar 120g", "R 1 012,99") + card("Shoprite", "Milk 1L", "R 9,99"))).toEqual([
    expect.objectContaining({ store: "checkers", name: "Salt & Vinegar 120g", price: 1012.99, size: { value: 120, unit: "g" }, id: "pricey-bf708e38-fb12-48a8-a48a-7fd900775489" }),
  ]);
  const [special, usual] = parsePricey(card("Woolworths", "Olive Oil 1L", "R 269,99", undefined, "R 294,99") + card("Checkers", "Milk 1L", "R 19,99"));
  expect([special.was, usual.was]).toEqual([294.99, undefined]);
  // Made-up sample products turn up in every search, without a real id.
  expect(parsePricey(card("Checkers", "Sunflower Oil 2L", "R 42,99", "cmmrb5pw9000bwvrjfchmrg8e"))).toEqual([]);
});

it("tells a Pricey page with only other stores from one whose layout changed", async () => {
  const page = (html: string) => vi.stubGlobal("fetch", async () => new Response(html));
  const link = 'href="/product/bf708e38-fb12-48a8-a48a-7fd900775489"';
  page(`<p class="uppercase tracking-widest mb-0.5">Clicks</p><a ${link}><h3>Omo Auto 2kg</h3></a><p>R 99,99</p>`);
  expect(await searchPricey("washing powder")).toEqual([]);
  page(`<a ${link}>New layout</a>`);
  await expect(searchPricey("milk")).rejects.toThrow("format changed");
  vi.unstubAllGlobals();
});
