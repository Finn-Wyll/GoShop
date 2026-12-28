import type { StoreId } from "../../types";
import { request } from "../http";
import type { BoxedStore } from "./boxed";

/**
 * Checkers and Pick n Pay turn automated visits to their own sites away. My
 * Catalogue republishes their leaflets, and its robots.txt allows these pages.
 * It lives off this data, so keep to one small check a few times a day.
 */
const SITE = "https://my-catalogue.co.za";

/** KwaZulu-Natal branches. Each lists the leaflets that apply there, but some pages are empty or stale, so they are tried in turn. */
const BRANCHES: Record<BoxedStore, string[]> = {
  checkers: ["pietermaritzburg/checkers/town-bush-valley-rd", "pietermaritzburg/checkers/brookside-mall-cnr-gumtree-willow-roads"],
  pnp: [
    "pietermaritzburg/pick-n-pay-supermarket/cnr-cleland-blackburrow-rd",
    "durban/pick-n-pay-supermarket/musgrave-rd",
    "balito/pick-n-pay-supermarket/ballito-junction-shop-1",
    "margate/pick-n-pay-supermarket/cnr-wartski-drive-main-rd",
  ],
};
/** Longer ones are toys, back to school and the like. */
const WEEKLY_DAYS = 15;
const MOST_LEAFLETS = 3;
const MOST_PAGES = 12;
const PAUSE_MS = 700;

export interface Leaflet {
  store: StoreId;
  pictures: { file: string; url: string }[];
  /** ISO dates, where the site gives them. */
  from?: string;
  to?: string;
}

const iso = (date: string) => date.split("/").reverse().join("-");

/** The weekly leaflets a branch page lists for a day. */
export function parseBranch(html: string, day: string) {
  const links = html.matchAll(/href="(https:\/\/my-catalogue\.co\.za\/[\w-]+\/catalogue-\d+-0)"[^>]*title="[^"]*?(\d\d\/\d\d\/\d{4}) - (\d\d\/\d\d\/\d{4})/g);
  const all = [...links].map(([, url, from, to]) => ({ url, from: iso(from), to: iso(to) }));
  return all.filter((l, i) => {
    const days = (Date.parse(l.to) - Date.parse(l.from)) / 86_400_000;
    return l.from <= day && day <= l.to && days < WEEKLY_DAYS && all.findIndex((o) => o.url === l.url) === i;
  });
}

export function parseLeaflet(html: string): Leaflet["pictures"] {
  const pages = html.matchAll(/id="page_\d+"[^>]*?src="(https:\/\/my-catalogue\.co\.za\/public\/gimg\/[\d/]+\/([\d-]+\.jpg))"/g);
  return [...pages].map(([, url, file]) => ({ file, url }));
}

export async function fetchBranch(store: BoxedStore, day: string): Promise<Leaflet[]> {
  const page = async (url: string) => (await request(url)).text();
  const pause = () => new Promise((done) => setTimeout(done, PAUSE_MS));
  let reached = false;
  for (const branch of BRANCHES[store]) {
    const html = await page(`${SITE}/stores/${branch}`).catch((e: Error) => void console.warn(`My Catalogue ${branch}: ${e.message}`));
    reached ||= html !== undefined;
    const found: Leaflet[] = [];
    for (const { url, from, to } of parseBranch(html ?? "", day).slice(0, MOST_LEAFLETS)) {
      await pause();
      const pictures = parseLeaflet(await page(url));
      if (!pictures.length) throw new Error("my-catalogue.co.za page format changed");
      found.push({ store, from, to, pictures: pictures.slice(0, MOST_PAGES) });
    }
    if (found.length) return found;
    await pause();
  }
  if (!reached) throw new Error("my-catalogue.co.za could not be reached");
  return [];
}
