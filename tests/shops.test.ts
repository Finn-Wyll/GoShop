import { describe, expect, it, vi } from "vitest";
import { matchProducts } from "@/lib/match";
import { parseSize } from "@/lib/size";
import { mergeShelves } from "@/lib/sources/shops";
import { readSlowly } from "@/lib/sources/shops/slowly";
import { parseAisle, parseSitemap } from "@/lib/sources/shops/woolworths";
import type { Origin, RawProduct } from "@/lib/types";

const record = (id: string, value: string, data: object) => `{"matched_terms":[],"labels":{},"data":${JSON.stringify({ id, url: `prod/Food/_/A-${id}`, ...data })},"value":${JSON.stringify(value)},"is_slotted":false}`;

describe("Woolworths' aisle pages", () => {
  it("reads name, price, usual price and link", () => {
    const html = `<script>x = {"results":[${record("1", 'Salad  Tomatoes 1 kg', { p10: 36.99, p30: 34.99, p10_wp: 0 })},${record("2", 'Mince "Lean" {500 g}', { p10: 64.99, p10_wp: 74.99 })},${record("3", "Sold out", { p10: 0 })}],"total_num_results":31}</script>`;
    expect(parseAisle(html)).toEqual({
      total: 31,
      products: [
        { id: "1", name: "Salad Tomatoes 1 kg", price: 36.99, was: undefined, url: "https://www.woolworths.co.za/prod/Food/_/A-1" },
        { id: "2", name: 'Mince "Lean" {500 g}', price: 64.99, was: 74.99, url: "https://www.woolworths.co.za/prod/Food/_/A-2" },
      ],
    });
  });

  it("keeps grocery aisles only", () => {
    const loc = (p: string) => `<loc>https://www.woolworths.co.za/browse/food-south-africa/${p}</loc>`;
    expect(parseSitemap(loc("pantry/oils-vinegars") + loc("pantry/oils-vinegars") + loc("pets/pet-toys") + loc("valentines-day/gifts"))).toEqual(["pantry/oils-vinegars"]);
  });
});

describe("reading slowly", () => {
  it("goes on after a fault, tries that page once more, and stops when told no", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    const asked: string[] = [];
    let saved = 0;
    const visit = async (page: string) => {
      asked.push(page);
      if (page === "b" && asked.filter((p) => p === "b").length === 1) throw new Error("timeout");
      if (page === "d") throw new Error("shop answered 403");
      return { products: [{ id: page, name: page, price: 1 }], more: page === "a" ? ["d", "e"] : [] };
    };
    const done = readSlowly("Shop", ["a", "b", "c"], visit, async (p) => void (saved = p.length));
    await vi.runAllTimersAsync();
    await done;
    expect(asked).toEqual(["a", "b", "c", "d"]);
    expect(saved).toBe(2);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});

describe("what a shorter read leaves out", () => {
  it("keeps its last price, with its own date, for 30 days", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => ({ id, name: id, price: 1 }));
    const old = { at: "2026-12-20T00:00:00.000Z", products: [a, b, { ...c, seen: "2026-11-01T00:00:00.000Z" }] };
    expect(mergeShelves(old, { at: "2026-12-29T00:00:00.000Z", products: [{ ...a, price: 2 }] }).products).toEqual([{ ...a, price: 2 }, { ...b, seen: old.at }]);
    expect(mergeShelves(null, { at: old.at, products: [a] }).products).toEqual([a]);
  });
});

describe("a shop's own site", () => {
  const p = (origin: Origin, name: string, price: number): RawProduct => ({ id: `${origin}-${name}`, store: "woolworths", name, price, size: parseSize(name), origin });
  const picks = (...products: RawProduct[]) => matchProducts("tomatoes", products).byStore.woolworths.map((m) => m.product.id);

  it("comes before a site that copies it, even when that says less", () => {
    expect(picks(p("pricey", "Roma Tomatoes 1 kg", 30), p("shop", "Salad Tomatoes 1 kg", 36.99))[0]).toBe("shop-Salad Tomatoes 1 kg");
  });
  it("replaces the copy of the same product", () => {
    expect(picks(p("pricey", "Salad Tomatoes 1kg", 30), p("shop", "Salad Tomatoes 1 kg", 36.99))).toEqual(["shop-Salad Tomatoes 1 kg"]);
  });
  it("does not beat a better fitting size", () => {
    expect(picks(p("shop", "Rosa Tomatoes 400 g", 46.99), p("pricey", "Roma Tomatoes 1 kg", 30))[0]).toBe("pricey-Roma Tomatoes 1 kg");
  });
});
