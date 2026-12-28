import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { rands } from "../../format";
import { parseSize } from "../../size";
import type { LeafletStatus, RawProduct, SparChoice, StoreId, StoreSpecials } from "../../types";
import { parseBoxedPage, type BoxedStore } from "./boxed";
import { fetchBranch, type Leaflet } from "./catalogue";
import { parsePage, type Deal, type Page } from "./deals";
import { request } from "../http";
import { readPage, type TextBox } from "./read";
import { fetchRegion, pictureUrl, type Leaflets } from "./site";

/**
 * Reading a page takes a few seconds, so what was read is kept on disk. A new
 * leaflet has new file names, which means a page never needs reading twice.
 */
const DIR = path.join(/* turbopackIgnore: true */ process.cwd(), ".goshop", "leaflets");
const CHECK_EVERY = 6 * 3600_000;
const KEEP = 45 * 86_400_000;

/** After a failed check, how long to leave a site alone. */
const RETRY_AFTER = 30_000;
/** Read as well as SPAR's, for the one province whose branches we follow. */
const BOXED: BoxedStore[] = ["checkers", "pnp"];
const BOXED_REGION = "KZN";

const pageFile = (picture: string) => path.join(DIR, `${picture}.json`);

async function load<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Written beside and moved into place, so a lookup never sees half a file. */
async function save(file: string, data: unknown) {
  await mkdir(DIR, { recursive: true });
  const part = `${file}.${process.pid}.part`;
  await writeFile(part, JSON.stringify(data));
  await rename(part, file);
}

async function prune() {
  for (const name of await readdir(DIR)) {
    const file = path.join(DIR, name);
    if (Date.now() - (await stat(file)).mtimeMs > KEEP) await rm(file);
  }
}

interface ReadPage extends Page {
  /** Whether it says it is for KwaZulu-Natal. */
  local: boolean;
}

const parsed = new Map<string, ReadPage>();
async function savedPage(file: string, store: StoreId): Promise<ReadPage | null> {
  const known = parsed.get(file);
  if (known) return known;
  const boxes = await load<TextBox[]>(pageFile(file));
  if (!boxes) return null;
  const page = {
    ...(store === "spar" ? parsePage(boxes) : { deals: parseBoxedPage(boxes, store as BoxedStore), from: null, to: null }),
    local: boxes.some((b) => /kwa\s?zulu|natal/i.test(b.text)),
  };
  parsed.set(file, page);
  return page;
}

/** Today in South Africa, as an ISO date. */
const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(now);
const isOn = (p: Pick<Page, "from" | "to">, day: string) => p.from !== null && p.to !== null && p.from <= day && day <= p.to;

export interface DatedDeal extends Deal {
  store: StoreId;
  /** The picture's file name, and where the original is. */
  file: string;
  image: string;
  until: string;
}

/** Keeps what is on today. A page without dates goes by the rest of its leaflet, and is left out if none has any. */
export function currentDeals({ store, from, to }: Pick<Leaflet, "store" | "from" | "to">, pages: { file: string; url: string; page: Page }[], day: string): DatedDeal[] {
  const dated = from && to ? { from, to } : pages.find(({ page }) => page.to)?.page;
  return pages.flatMap(({ file, url, page }) => {
    const dates = page.to ? page : dated;
    return dates && isOn(dates, day) ? page.deals.map((d) => ({ ...d, store, file, image: url, until: dates.to! })) : [];
  });
}

const groupFor = (groups: Leaflets[], type: string) => groups.find((g) => g.type === type) ?? groups.find((g) => g.type === "SPAR") ?? groups[0];
const sparLeaflets = (group: Leaflets | undefined): Leaflet[] => (group?.leaflets ?? []).map((files) => ({ store: "spar", pictures: files.map((file) => ({ file, url: pictureUrl(file) })) }));

async function savedDeals(leaflets: Leaflet[]): Promise<DatedDeal[]> {
  const day = today();
  const perLeaflet = await Promise.all(
    leaflets.map(async (leaflet) => {
      const pages = (await Promise.all(leaflet.pictures.map(async (p) => ({ ...p, page: await savedPage(p.file, leaflet.store) })))).flatMap(({ page, ...p }) => (page ? [{ ...p, page }] : []));
      // Branch pages can list another province's leaflet beside their own. Prices differ, so it has to say it is ours.
      if (leaflet.store !== "spar" && !pages.some(({ page }) => page.local)) return [];
      return currentDeals(leaflet, pages, day);
    }),
  );
  // Stores print the same special in more than one leaflet.
  return perLeaflet.flat().filter((d, i, all) => !all.slice(0, i).some((o) => o.price === d.price && o.buy === d.buy && o.perKg === d.perKg && alike(o.name, d.name)));
}

/** Whether two names are the same but for a misread letter or space. */
export function alike(a: string, b: string): boolean {
  const pairs = (s: string) => {
    const letters = s.toLowerCase().replace(/[^a-z\d]/g, "");
    return new Set(Array.from(letters.slice(1), (c, i) => letters[i] + c));
  };
  const [x, y] = [pairs(a), pairs(b)];
  return (2 * [...x].filter((p) => y.has(p)).length) / (x.size + y.size) > 0.85;
}

const plain = (name: string) =>
  name
    .replace(/\s*\([^)]*\)?/g, "")
    .replace(/\s+or\s+[\w&'-]+/gi, "")
    .replace(/\s+(?:assorted|all variants)\b/gi, "");

const CARDS: Partial<Record<StoreId, string>> = { spar: "a SPAR Rewards", pnp: "a Smart Shopper", checkers: "an Xtra Savings" };

export function toProduct(deal: DatedDeal, i: number): RawProduct {
  const note = [
    deal.buy > 1 && `Only when you buy ${deal.buy} for ${rands(deal.price)}.`,
    deal.card && `Needs ${CARDS[deal.store]} card.`,
  ].filter(Boolean).join(" ");
  return {
    id: `leaflet-${deal.file}-${i}`,
    store: deal.store,
    name: deal.name,
    plainName: plain(deal.name),
    price: Math.round((deal.price / deal.buy) * 100) / 100,
    size: deal.perKg ? { value: 1000, unit: "g" } : parseSize(deal.name),
    url: deal.image,
    leaflet: { image: deal.image, at: deal.at },
    origin: "leaflet",
    buy: deal.buy > 1 ? deal.buy : undefined,
    until: deal.until,
    note: note || undefined,
  };
}

interface Saved<T> {
  at: string;
  found: T;
}
const loadFound = async <T>(file: string) => {
  const saved = await load<Partial<Saved<T>>>(file);
  return saved?.at && saved.found ? (saved as Saved<T>) : null;
};
const sparFile = (region: string) => path.join(DIR, `region-${region}.json`);
const branchFile = (store: BoxedStore) => path.join(DIR, `branch-${store}.json`);
const boxedFor = (region: string) => (region === BOXED_REGION ? BOXED : []);

/** Specials read so far. Never waits for reading, so shelf prices are not held up. */
export async function leafletProducts({ region, type }: SparChoice): Promise<RawProduct[]> {
  const spar = loadFound<Leaflets[]>(sparFile(region)).then((s) => s && { at: s.at, leaflets: sparLeaflets(s.found.length ? groupFor(s.found, type) : undefined) });
  const boxed = boxedFor(region).map((store) => loadFound<Leaflet[]>(branchFile(store)).then((s) => s && { at: s.at, leaflets: s.found }));
  const all = await Promise.all([spar, ...boxed]);
  const products = await Promise.all(all.map(async (s) => (s ? (await savedDeals(s.leaflets)).map((d, i) => ({ ...toProduct(d, i), seen: s.at })) : [])));
  return products.flat();
}

const triedAt = new Map<string, number>();
const checking = new Map<string, Promise<unknown>>();
/** What a site listed when it was last checked, checking again when that was a while ago. Null if it never answered. */
function upToDate<T>(file: string, fetchIt: () => Promise<T>): Promise<Saved<T> | null> {
  const already = checking.get(file) as Promise<Saved<T> | null> | undefined;
  if (already) return already;
  const check = async () => {
    const saved = await loadFound<T>(file);
    const wait = Date.now() - (triedAt.get(file) ?? 0) < RETRY_AFTER;
    if (wait || (saved && Date.now() - Date.parse(saved.at) < CHECK_EVERY)) return saved;
    triedAt.set(file, Date.now());
    try {
      const fresh = { at: new Date().toISOString(), found: await fetchIt() };
      await save(file, fresh);
      await prune();
      return fresh;
    } catch (e) {
      console.warn(`${path.basename(file, ".json")}: ${(e as Error).message}`);
      return saved;
    }
  };
  const answer = check().finally(() => checking.delete(file));
  checking.set(file, answer);
  return answer;
}

interface Job {
  started: number;
  running: boolean;
  done: number;
  total: number;
  failed: Partial<Record<StoreId, number>>;
}
const jobs = new Map<string, Job>();
/** Pages are read one at a time. The reader already uses every core. */
let queue: Promise<unknown> = Promise.resolve();

async function readAll(leaflets: Leaflet[], job: Job) {
  const day = today();
  for (const { store, pictures } of leaflets) {
    let left = pictures.length;
    for (const { file, url } of pictures) {
      try {
        if (!(await savedPage(file, store))) await save(pageFile(file), await readPage(Buffer.from(await (await request(url)).arrayBuffer())));
      } catch (e) {
        job.failed[store] = (job.failed[store] ?? 0) + 1;
        console.warn(`Leaflet page ${file}: ${(e as Error).message}`);
      }
      job.done++;
      left--;
      const page = await savedPage(file, store);
      // SPAR's site keeps old leaflets up. Once one page says so, skip the rest.
      if (page?.to && !isOn(page, day)) break;
    }
    job.done += left;
  }
}

/** Says how far reading has got, and starts it when the leaflets have not been checked lately. */
export async function leafletStatus({ region, type: wanted }: SparChoice): Promise<LeafletStatus> {
  const boxed = boxedFor(region);
  const [spar, ...branches] = await Promise.all([
    upToDate(sparFile(region), () => fetchRegion(region)),
    ...boxed.map((store) => upToDate(branchFile(store), () => fetchBranch(store, today()))),
  ]);
  if (!spar && !branches.some((b) => b)) throw new Error("no site with leaflets could be reached");

  const group = spar?.found.length ? groupFor(spar.found, wanted) : undefined;
  const sources: { store: StoreId; leaflets: Leaflet[] | null }[] = [
    { store: "spar", leaflets: spar && sparLeaflets(group) },
    ...boxed.map((store, i) => ({ store, leaflets: branches[i]?.found ?? null })),
  ];
  const leaflets = sources.flatMap((s) => s.leaflets ?? []);

  const key = leaflets.flatMap((l) => l.pictures.map((p) => p.file)).join();
  let job = jobs.get(key);
  if (!job || (!job.running && Date.now() - job.started > CHECK_EVERY)) {
    const next: Job = { started: Date.now(), running: true, done: 0, total: leaflets.flatMap((l) => l.pictures).length, failed: {} };
    jobs.set(key, (job = next));
    queue = queue.then(() => readAll(leaflets, next)).catch((e) => console.warn(e)).finally(() => (next.running = false));
  }

  const stores = await Promise.all(
    sources.map(async ({ store, leaflets: mine }): Promise<StoreSpecials> => {
      const deals = await savedDeals(mine ?? []);
      return { store, reached: mine !== null, deals: deals.length, until: deals.map((d) => d.until).sort()[0] ?? null, failed: job.failed[store] ?? 0 };
    }),
  );
  return { region, type: group?.type ?? wanted, types: spar?.found.map((g) => g.type) ?? [], reading: job.running, done: job.done, total: job.total, small: group?.small ?? 0, stores };
}
