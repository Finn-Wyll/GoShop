import type { ShopProduct } from "./index";

/** Takes everything found so far. */
export type Deliver = (products: ShopProduct[]) => Promise<void>;

export interface Visit {
  products: ShopProduct[];
  /** Pages to read as well, last of all. */
  more?: string[];
}

const PAUSE_MS = 10_000;
const REST_MS = [60_000, 180_000, 600_000];
const DELIVER_EVERY = 25;
/** The shop said no, or "come back later". Neither is a fault to try again. */
const REFUSED = /answered (?:401|403|429|503)$/;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Reads a shop's pages one at a time, ten seconds apart. Hands over what it has
 * every few pages, so a read that is cut short still counts.
 */
export async function readSlowly(shop: string, queue: string[], visit: (page: string) => Promise<Visit>, deliver: Deliver, welcome = () => true) {
  const found = new Map<string, ShopProduct>();
  const retried = new Set<string>();
  let missed = 0;
  let pages = 0;
  while (queue.length) {
    await wait(PAUSE_MS);
    if (!welcome()) break;
    const page = queue.shift()!;
    try {
      const { products, more = [] } = await visit(page);
      for (const p of products) found.set(p.id, p);
      queue.push(...more);
      missed = 0;
      if (++pages % DELIVER_EVERY === 0) await deliver([...found.values()]);
    } catch (e) {
      const { message } = e as Error;
      console.warn(`${shop}, ${page}: ${message}`);
      // It is given longer and longer to recover. If that does not help, it is left alone.
      if (REFUSED.test(message) || ++missed > REST_MS.length) break;
      if (!retried.has(page)) queue.push(page);
      retried.add(page);
      await wait(REST_MS[missed - 1]);
    }
  }
  if (!found.size) throw new Error(`${shop} could not be read`);
  await deliver([...found.values()]);
  console.log(`${shop}: ${found.size} products on ${pages} pages, ${queue.length} pages left`);
}
