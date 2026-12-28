import { request } from "../http";

/**
 * SPAR puts its current leaflets on spar.co.za as pictures, one page per region.
 * Its robots.txt allows these pages. The store finder is off limits there.
 */
const SITE = "https://www.spar.co.za";

export interface Leaflets {
  /** Kind of store, as SPAR names it: SPAR, SUPERSPAR, KWIKSPAR, SAVEMOR. */
  type: string;
  /** Each leaflet is a list of picture file names, in page order. */
  leaflets: string[][];
  /** Pages left out because their pictures are too small to read. */
  small: number;
}

/**
 * Some leaflets are only put up at about 800 pixels wide. At that size "750 g"
 * reads as "150 g", which would turn a right price into a wrong comparison.
 */
const MIN_WIDTH = 1200;

const regionUrl = (region: string) => `${SITE}/regional-specials/${region}`;

export const pictureUrl = (file: string) => `${SITE}/assets/cms/${file}`;

/** The page carries its data as one flat list in which objects and lists point at positions. */
function unflatten(flat: unknown[]): (at: unknown) => unknown {
  const read = (at: unknown, depth: number): unknown => {
    if (typeof at !== "number" || at < 0 || depth > 20) return undefined;
    const value = flat[at];
    if (Array.isArray(value)) return value.map((v) => read(v, depth + 1));
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [String(flat[Number(k.slice(1))]), read(v, depth + 1)]));
    }
    return value;
  };
  return (at) => read(at, 0);
}

interface Region {
  leaflet_groups: { title: string; leaflets: { leaflet_items: { url: string; width?: number }[] }[] }[];
}

export function parseRegion(html: string): Leaflets[] {
  const chunk = /streamController\.enqueue\(("(?:[^"\\]|\\.)*")\)/.exec(html)?.[1];
  const flat: unknown = chunk && JSON.parse((JSON.parse(chunk) as string).split("\n")[0]);
  if (!Array.isArray(flat)) throw new Error("spar.co.za page format changed");
  const key = `_${flat.indexOf("leaflet_groups")}`;
  const at = flat.findIndex((v) => v && typeof v === "object" && !Array.isArray(v) && key in v);
  if (at < 0) throw new Error("spar.co.za page format changed");
  const { leaflet_groups } = unflatten(flat)(at) as Region;
  return leaflet_groups.map(({ title, leaflets }) => {
    const pages = leaflets.map((l) => l.leaflet_items.map((i) => ({ file: i.url.split("/").pop()!, small: (i.width ?? MIN_WIDTH) < MIN_WIDTH })).filter((p) => /^[\w.-]+\.(jpe?g|png|webp)$/i.test(p.file)));
    return {
      type: title,
      leaflets: pages.map((l) => l.filter((p) => !p.small).map((p) => p.file)).filter((l) => l.length),
      small: pages.flat().filter((p) => p.small).length,
    };
  });
}

export async function fetchRegion(region: string): Promise<Leaflets[]> {
  return parseRegion(await (await request(regionUrl(region))).text());
}
