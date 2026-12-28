import type { NextRequest } from "next/server";
import { lookupPrices } from "@/lib/lookup";
import { sparChoice } from "@/lib/spar";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const text = params.get("item")?.replace(/\s+/g, " ").trim() ?? "";
  if (text.length < 2 || text.length > 80 || !/[a-z]/i.test(text)) {
    return Response.json({ error: "Send an item name between 2 and 80 characters." }, { status: 400 });
  }
  return Response.json(await lookupPrices(text, sparChoice(params)));
}
