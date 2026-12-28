/**
 * Reads the leaflets of the home province and hands them to the hosted app.
 * Run by .github/workflows/leaflets.yml. Without GOSHOP_URL it only reads.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { AUDIENCE } from "@/lib/github";
import { leafletStatus, reading } from "@/lib/sources/leaflet";
import { HOME_REGION } from "@/lib/types";

const DIR = path.join(process.cwd(), ".goshop", "leaflets");
const LISTS = [`region-${HOME_REGION}`, "branch-checkers", "branch-pnp"];
const started = Date.now();
const problems: string[] = [];

const { types } = await leafletStatus({ region: HOME_REGION, type: "SPAR" });
for (const type of new Set(["SPAR", ...types])) {
  const choice = { region: HOME_REGION, type };
  await leafletStatus(choice);
  await reading();
  for (const { store, deals, failed } of (await leafletStatus(choice)).stores) {
    console.log(`${type}, ${store}: ${deals} specials, ${failed} pages failed`);
    if (failed) problems.push(`${failed} ${store} pages could not be read`);
  }
}

const names = (await readdir(DIR)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const contents = async (name: string) => JSON.parse(await readFile(path.join(DIR, `${name}.json`), "utf8"));
for (const list of LISTS) {
  // After a failed check the previous list is used again, so its date tells.
  const at = names.includes(list) ? Date.parse((await contents(list)).at) : 0;
  if (started - at > 12 * 3600_000) problems.push(`${list} could not be fetched`);
}

if (process.env.GOSHOP_URL) {
  const fresh: string[] = [];
  for (const name of names) if (!LISTS.includes(name) && (await stat(path.join(DIR, `${name}.json`))).mtimeMs >= started) fresh.push(name);
  // Lists last, so the app never shows a leaflet whose pages have not arrived.
  for (const name of [...fresh, ...LISTS.filter((l) => names.includes(l))]) await send(name, await contents(name));
  console.log(`Sent ${fresh.length} new pages.`);
}

// A failed run makes GitHub email the owner.
if (problems.length) {
  console.error([...new Set(problems)].join("\n"));
  process.exitCode = 1;
}

async function identity(): Promise<string> {
  const res = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=${AUDIENCE}`, { headers: { authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!res.ok) throw new Error(`GitHub gave no identity token: ${res.status}`);
  return (await res.json()).value;
}

/** Tries for a few minutes, since a push starts this and the app's own update together. */
async function send(name: string, data: unknown) {
  for (let left = 10; ; left--) {
    const res = await fetch(new URL("/api/leaflets", process.env.GOSHOP_URL), {
      method: "POST",
      headers: { authorization: `Bearer ${await identity()}`, "content-type": "application/json" },
      body: JSON.stringify({ name, data }),
    }).catch((e: Error) => ({ ok: false, status: e.message }));
    if (res.ok) return;
    if (!left) throw new Error(`${name} was not accepted: ${res.status}`);
    await new Promise((r) => setTimeout(r, 30_000));
  }
}
