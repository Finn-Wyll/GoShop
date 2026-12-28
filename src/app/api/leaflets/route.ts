import { after, type NextRequest } from "next/server";
import { leafletStatus, reading } from "@/lib/sources/leaflet";
import { sparChoice } from "@/lib/spar";

/** A week of new leaflets takes a minute or two to read. */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const choice = sparChoice(request.nextUrl.searchParams);
  if (!choice) return Response.json({ error: "Send a region, like KZN." }, { status: 400 });
  try {
    const status = await leafletStatus(choice);
    // Hosts stop a function once it has answered, unless told there is more to do.
    if (status.reading) after(reading);
    return Response.json(status);
  } catch (e) {
    console.warn(`Leaflets: ${(e as Error).message}`);
    return Response.json({ error: "The leaflets could not be reached." }, { status: 502 });
  }
}
