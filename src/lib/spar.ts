import { isSparRegion, type SparChoice } from "./types";

/** Reads which SPAR to use from ?region=WC&type=SPAR. */
export function sparChoice(params: URLSearchParams): SparChoice | undefined {
  const region = params.get("region");
  return isSparRegion(region) ? { region, type: params.get("type")?.slice(0, 40) || "SPAR" } : undefined;
}
