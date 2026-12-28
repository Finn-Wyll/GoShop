import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Keeps what was read off leaflets, so no page is read twice. On your own
 * computer that is a folder. A hosted copy has no lasting disk, so it uses a
 * private Vercel Blob store when one is connected.
 */
export const HOSTED = Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const DIR = path.join(/* turbopackIgnore: true */ process.cwd(), ".goshop", "leaflets");
const PREFIX = "leaflets/";
const KEEP_DAYS = 45;

/** Each visit to the store counts towards its free allowance, so a hosted copy also remembers for a while. */
const REMEMBER = 10 * 60_000;
const REMEMBER_MISSING = 30_000;
const remembered = new Map<string, { at: number; data: unknown }>();

export async function load<T>(name: string): Promise<T | null> {
  if (!HOSTED) {
    try {
      return JSON.parse(await readFile(path.join(DIR, `${name}.json`), "utf8")) as T;
    } catch {
      return null;
    }
  }
  const known = remembered.get(name);
  if (known && Date.now() - known.at < (known.data === null ? REMEMBER_MISSING : REMEMBER)) return known.data as T | null;
  try {
    const { get } = await import("@vercel/blob");
    const found = await get(`${PREFIX}${name}.json`, { access: "private", useCache: false });
    const data = found?.statusCode === 200 ? ((await new Response(found.stream).json()) as T) : null;
    remembered.set(name, { at: Date.now(), data });
    return data;
  } catch (e) {
    console.warn(`Leaflet store, ${name}: ${(e as Error).message}`);
    return null;
  }
}

export async function save(name: string, data: unknown) {
  const text = JSON.stringify(data);
  if (HOSTED) {
    const { put } = await import("@vercel/blob");
    await put(`${PREFIX}${name}.json`, text, { access: "private", allowOverwrite: true, contentType: "application/json", ttlDays: KEEP_DAYS });
    remembered.set(name, { at: Date.now(), data });
    return;
  }
  // Written beside and moved into place, so a lookup never sees half a file.
  await mkdir(DIR, { recursive: true });
  const file = path.join(DIR, `${name}.json`);
  const part = `${file}.${process.pid}.part`;
  await writeFile(part, text);
  await rename(part, file);
}

/** Throws out leaflets that ended long ago. The hosted store does so by itself. */
export async function prune() {
  if (HOSTED) return;
  const old = Date.now() - KEEP_DAYS * 86_400_000;
  for (const name of await readdir(DIR)) {
    const file = path.join(DIR, name);
    if ((await stat(file)).mtimeMs < old) await rm(file);
  }
}
