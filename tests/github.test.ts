import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { isOurWorkflow } from "@/lib/github";

const OURS = "Finn-Wyll/GoShop/.github/workflows/leaflets.yml@refs/heads/main";
type Key = Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];
let key: Key, stranger: Key, keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const pair = await generateKeyPair("RS256");
  key = pair.privateKey;
  stranger = (await generateKeyPair("RS256")).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k", alg: "RS256" }] });
});

async function check({ workflow = OURS, audience = "goshop", issuer = "https://token.actions.githubusercontent.com", expires = "5m", signer = key } = {}) {
  const token = await new SignJWT({ job_workflow_ref: workflow }).setProtectedHeader({ alg: "RS256", kid: "k" }).setAudience(audience).setIssuer(issuer).setExpirationTime(expires).sign(signer);
  return isOurWorkflow(`Bearer ${token}`, keys);
}

describe("who may send leaflets", () => {
  it("takes them from this repository's workflow", async () => expect(await check()).toBe(true));
  it("takes shop prices too", async () => expect(await check({ workflow: "Finn-Wyll/GoShop/.github/workflows/shops.yml@refs/heads/main" })).toBe(true));
  it("refuses everyone else", async () => {
    expect(await isOurWorkflow(null, keys)).toBe(false);
    expect(await isOurWorkflow("Bearer nonsense", keys)).toBe(false);
    expect(await check({ workflow: "someone/GoShop/.github/workflows/leaflets.yml@refs/heads/main" })).toBe(false);
    expect(await check({ workflow: "Finn-Wyll/GoShop/.github/workflows/other.yml@refs/heads/main" })).toBe(false);
    expect(await check({ audience: "other" })).toBe(false);
    expect(await check({ issuer: "https://example.com" })).toBe(false);
    expect(await check({ expires: "-1m" })).toBe(false);
    expect(await check({ signer: stranger })).toBe(false);
  });
});
