import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Who the token is meant for. The workflow asks GitHub for one with this name on it. */
export const AUDIENCE = "goshop";
const ISSUER = "https://token.actions.githubusercontent.com";
const WORKFLOW = "finn-wyll/goshop/.github/workflows/leaflets.yml@";

const githubKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

/** Whether a request comes from this repository's own leaflet workflow, going by the short-lived token GitHub signs for each run. */
export async function isLeafletWorkflow(authorization: string | null, keys: JWTVerifyGetKey = githubKeys): Promise<boolean> {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"], requiredClaims: ["exp"] });
    return String(payload.job_workflow_ref).toLowerCase().startsWith(WORKFLOW);
  } catch (e) {
    console.warn(`Leaflet upload refused: ${(e as Error).message}`);
    return false;
  }
}
