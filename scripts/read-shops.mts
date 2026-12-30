/**
 * Reads the shelf prices on the shops' own sites and hands them to the hosted
 * app. Run by .github/workflows/shops.yml. Without GOSHOP_URL it only reads.
 * AISLES, as "woolworths:pantry/tea pnp:eggs44805192", reads just those.
 */
import { SHOPS, shelfName, type Shelf, type ShopId } from "@/lib/sources/shops";
import { readPnp } from "@/lib/sources/shops/pnp";
import type { Deliver } from "@/lib/sources/shops/slowly";
import { readWoolworths } from "@/lib/sources/shops/woolworths";
import { save } from "@/lib/sources/leaflet/shelf";
import { send } from "./send";

const READERS: Record<ShopId, (deliver: Deliver, only: string[]) => Promise<void>> = { pnp: readPnp, woolworths: readWoolworths };
const aisles = (process.env.AISLES ?? "").split(/\s+/).filter(Boolean);

for (const shop of SHOPS) {
  const only = aisles.filter((a) => a.startsWith(`${shop}:`)).map((a) => a.slice(shop.length + 1));
  if (aisles.length && !only.length) continue;
  try {
    await READERS[shop]((products) => (process.env.GOSHOP_URL ? send : save)(shelfName(shop), { products, at: new Date().toISOString() } satisfies Shelf), only);
  } catch (e) {
    // The app keeps what it had. A failed run makes GitHub email the owner.
    console.error(`${shop}: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
