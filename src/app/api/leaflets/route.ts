import { after, type NextRequest } from "next/server";
import { isOurWorkflow } from "@/lib/github";
import { leafletStatus, reading } from "@/lib/sources/leaflet";
import { HOSTED, load, save } from "@/lib/sources/leaflet/shelf";
import { mergeShelves, SHOPS, shelfName, type Shelf } from "@/lib/sources/shops";
import { sparChoice } from "@/lib/spar";
import { HOME_REGION } from "@/lib/types";

/** Reading is slow on a small host, and what is read is saved page by page. */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const choice = sparChoice(request.nextUrl.searchParams);
  if (!choice) return Response.json({ error: "Send a region, like KZN." }, { status: 400 });

  // A hosted copy is sent the home province's leaflets each night, so opening the app only looks them up.
  // The host's own daily job still checks, in case nothing was sent.
  const cron = process.env.CRON_SECRET;
  const daily = Boolean(cron) && request.headers.get("authorization") === `Bearer ${cron}`;
  const read = !HOSTED || daily || choice.region !== HOME_REGION;
  try {
    const status = await leafletStatus(choice, read);
    // Hosts stop a function once it has answered, unless told there is more to do.
    if (status.reading) after(reading);
    return Response.json(status);
  } catch (e) {
    console.warn(`Leaflets: ${(e as Error).message}`);
    return Response.json({ error: "The leaflets could not be reached." }, { status: 502 });
  }
}

/** Takes in what the GitHub workflow read, one file at a time. */
export async function POST(request: NextRequest) {
  if (!HOSTED) return Response.json({ error: "Only a hosted copy takes leaflets in." }, { status: 404 });
  if (!(await isOurWorkflow(request.headers.get("authorization")))) return Response.json({ error: "Not allowed." }, { status: 401 });
  const { name, data } = (await request.json().catch(() => ({}))) as { name?: unknown; data?: unknown };
  if (typeof name !== "string" || !/^\w[\w.-]{0,150}$/.test(name) || typeof data !== "object" || !data) return Response.json({ error: "Send a name and data." }, { status: 400 });
  const isShelf = SHOPS.some((s) => shelfName(s) === name);
  await save(name, isShelf ? mergeShelves(await load<Shelf>(name), data as Shelf) : data);
  return Response.json({ saved: name });
}
