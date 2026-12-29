/**
 * Reads the shelf prices on the shops' own sites and hands them to the hosted
 * app. Run by .github/workflows/shops.yml. Without GOSHOP_URL it only reads.
 */
import { SHOPS, shelfName, type Shelf, type ShopId, type ShopProduct } from "@/lib/sources/shops";
import { readWoolworths } from "@/lib/sources/shops/woolworths";
import { save } from "@/lib/sources/leaflet/shelf";
import { send } from "./send";

const READERS: Partial<Record<ShopId, (deliver: (products: ShopProduct[]) => Promise<void>) => Promise<void>>> = { woolworths: readWoolworths };

for (const shop of SHOPS) {
  const read = READERS[shop];
  if (!read) continue;
  try {
    await read((products) => (process.env.GOSHOP_URL ? send : save)(shelfName(shop), { products, at: new Date().toISOString() } satisfies Shelf));
  } catch (e) {
    // The app keeps what it had. A failed run makes GitHub email the owner.
    console.error(`${shop}: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
