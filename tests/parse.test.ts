import { describe, expect, it } from "vitest";
import { findCatalogItem } from "@/lib/catalog";
import { itemKey, parseLine, parseList } from "@/lib/parse";
import { formatSize, parseSize } from "@/lib/size";

describe("parseSize", () => {
  it.each([
    ["Clover Full Cream Milk Fresh 2L", 2000, "ml"],
    ["White Star Super Maize Meal 2.5 kg", 2500, "g"],
    ["PnP Large Eggs 18 Pack", 18, "count"],
    ["Juice 6 x 200ml", 1200, "ml"],
    ["Ricoffy Coffee 750g x 12", 9000, "g"],
    ["Sugar 2,5kg", 2500, "g"],
  ])("%s", (name, value, unit) => expect(parseSize(name)).toEqual({ value, unit }));

  it("ignores names without a size", () => {
    expect(parseSize("White Hot Dog Roll Single")).toBeUndefined();
    expect(parseSize("70% Fat Spread")).toBeUndefined();
  });
  it("formats", () => expect([{ value: 2500, unit: "g" }, { value: 750, unit: "ml" }].map((s) => formatSize(s as never))).toEqual(["2.5 kg", "750 ml"]));
});

describe("parseLine", () => {
  it.each([
    ["2x milk", "milk", 2],
    ["2 x milk 2l", "milk 2l", 2],
    ["milk x3", "milk", 3],
    ["3 bananas", "bananas", 3],
    ["2l milk", "2l milk", 1],
    ["30 eggs", "30 eggs", 1],
    ["2 ply toilet paper", "2 ply toilet paper", 1],
    ["- [ ] bread", "bread", 1],
    ["1. rice", "rice", 1],
  ])("%s", (line, text, qty) => expect(parseLine(line)).toEqual({ text, qty }));

  it("rejects lines with no words", () => expect(parseLine("  12 ")).toBeNull());
});

it("splits lists but keeps decimal commas", () => {
  expect(parseList("milk, bread\n2x eggs\n\nsugar 2,5kg").map((i) => i.text)).toEqual(["milk", "bread", "eggs", "sugar 2,5kg"]);
});

describe("staples", () => {
  it("matches however it is typed", () => {
    for (const t of ["Milk", "full cream milk", "Full Cream Milk 2L", "milk 2 litre"]) expect(itemKey(t)).toBe("milk-2l");
  });
  it("leaves other sizes and brands alone", () => {
    expect(findCatalogItem("milk 500ml")).toBeUndefined();
    expect(findCatalogItem("clover milk 2l")).toBeUndefined();
  });
});
