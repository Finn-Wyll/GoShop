import { AUDIENCE } from "@/lib/github";

/** Proves to the app that this is the repository's own workflow. */
async function identity(): Promise<string> {
  const res = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=${AUDIENCE}`, { headers: { authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!res.ok) throw new Error(`GitHub gave no identity token: ${res.status}`);
  return (await res.json()).value;
}

/** Tries for a few minutes, since a push starts this and the app's own update together. */
export async function send(name: string, data: unknown) {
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
