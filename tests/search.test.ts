import { describe, expect, it } from "vitest";
import { AISLES, CATALOG, findCatalogItem } from "@/lib/catalog";
import { itemKey } from "@/lib/parse";
import { nearly, search } from "@/lib/search";

const ids = (text: string) => search(text).items.map((i) => i.id);

describe("search", () => {
  it("finds items from the first letters, best first", () => {
    expect(ids("chee")[0]).toBe("cheddar");
    expect(ids("chee")).toEqual(expect.arrayContaining(["gouda", "feta", "cream-cheese"]));
    expect(ids("milk")[0]).toBe("milk-2l");
    expect(ids("toilet")).toEqual(["toilet-paper", "toilet-cleaner"]);
  });
  it("forgives one wrong letter", () => {
    expect(ids("chedar")[0]).toBe("cheddar");
    expect(ids("tomatos")[0]).toBe("tomatoes");
    expect(ids("bannana")[0]).toBe("bananas");
    expect(nearly("mlik", "milk")).toBe(true);
    expect(nearly("rice", "milk")).toBe(false);
  });
  it("keeps the quantity apart from the words", () => {
    expect(search("2 milk")).toMatchObject({ qty: 2, asTyped: null, first: "Full Cream Milk" });
    expect(search("3x chee")).toMatchObject({ qty: 3, asTyped: "chee", first: "Cheddar Cheese" });
  });
  it("takes a size we do not keep, or an unknown item, as typed", () => {
    expect(search("cheddar 900g")).toMatchObject({ asTyped: "cheddar 900g", first: "cheddar 900g" });
    expect(ids("cheddar 900g")).toContain("cheddar");
    expect(search("dragon fruit")).toMatchObject({ items: [], asTyped: "dragon fruit", first: "dragon fruit" });
  });
  it("offers a list of several at once", () => {
    expect(search("milk, bread, 2 tuna").several).toEqual(["milk", "bread", "2 tuna"]);
    expect(search("  ")).toMatchObject({ items: [], asTyped: null, first: null });
  });
});

describe("catalogue", () => {
  it("finds every item again by its own name", () => {
    for (const c of CATALOG) expect(itemKey(c.name), c.name).toBe(c.id);
  });
  it("gives no word to two different items, except eggs by size", () => {
    const wrong = CATALOG.flatMap((c) => c.aliases.filter((a) => findCatalogItem(a) !== c).map((a) => `${c.id}: ${a}`));
    expect(wrong).toEqual(["eggs-18: egg", "eggs-18: large egg"]);
  });
  it("has something in every aisle", () => {
    for (const aisle of Object.keys(AISLES)) expect(CATALOG.filter((c) => c.aisle === aisle).length, aisle).toBeGreaterThan(3);
  });
});
