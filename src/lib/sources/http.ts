const TIMEOUT_MS = 15_000;

/** A plain, honest user agent. If a site turns it away, we do not try to look like someone else. */
const HEADERS = { "user-agent": "Mozilla/5.0 (compatible; GroceryPriceLookup/1.0)" };

export async function request(url: string, init: RequestInit = {}, timeout = TIMEOUT_MS): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { ...HEADERS, ...init.headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res;
}
