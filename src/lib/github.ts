import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Who the token is meant for. The workflow asks GitHub for one with this name on it. */
export const AUDIENCE = "goshop";
const ISSUER = "https://token.actions.githubusercontent.com";
const WORKFLOWS = ["leaflets", "shops"].map((name) => `finn-wyll/goshop/.github/workflows/${name}.yml@`);

const githubKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

/** Whether a request comes from one of this repository's own price workflows, going by the short-lived token GitHub signs for each run. */
export async function isOurWorkflow(authorization: string | null, keys: JWTVerifyGetKey = githubKeys): Promise<boolean> {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"], requiredClaims: ["exp"] });
    const from = String(payload.job_workflow_ref).toLowerCase();
    return WORKFLOWS.some((w) => from.startsWith(w));
  } catch (e) {
    console.warn(`Leaflet upload refused: ${(e as Error).message}`);
    return false;
  }
}
