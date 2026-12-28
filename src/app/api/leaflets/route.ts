import type { NextRequest } from "next/server";
import { leafletStatus } from "@/lib/sources/leaflet";
import { sparChoice } from "@/lib/spar";

export async function GET(request: NextRequest) {
  const choice = sparChoice(request.nextUrl.searchParams);
  if (!choice) return Response.json({ error: "Send a region, like KZN." }, { status: 400 });
  try {
    return Response.json(await leafletStatus(choice));
  } catch (e) {
    console.warn(`Leaflets: ${(e as Error).message}`);
    return Response.json({ error: "The leaflets could not be reached." }, { status: 502 });
  }
}
