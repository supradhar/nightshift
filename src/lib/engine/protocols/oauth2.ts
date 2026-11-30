import crypto from "node:crypto";
import { decryptSecret, encryptSecret } from "@/lib/platform/crypto";

/**
 * OAuth2 PKCE challenge generator, authorization URL builder,
 * and encrypted token lifecycle helpers for FlowForge connectors.
 */

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
  method: "S256";
  state: string;
}

export interface StoredOAuthToken {
  accessTokenEnc: string;
  refreshTokenEnc?: string;
  tokenType: string;
  scope: string;
  expiresAtMs: number;
}

export function generatePkcePair(): PkcePair {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier, "ascii")
    .digest("base64url");
  const state = crypto.randomBytes(16).toString("hex");
  return { codeVerifier, codeChallenge, method: "S256", state };
}

export function buildAuthorizationUrl(input: {
  authorizeEndpoint: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
  pkce: PkcePair;
}): string {
  const url = new URL(input.authorizeEndpoint);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("scope", input.scopes.join(" "));
  url.searchParams.set("state", input.pkce.state);
  url.searchParams.set("code_challenge", input.pkce.codeChallenge);
  url.searchParams.set("code_challenge_method", input.pkce.method);
  return url.toString();
}

export function sealOAuthToken(input: {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  scope?: string;
  expiresInSec: number;
  nowMs?: number;
}): StoredOAuthToken {
  const nowMs = input.nowMs ?? Date.now();
  return {
    accessTokenEnc: encryptSecret(input.accessToken),
    refreshTokenEnc: input.refreshToken ? encryptSecret(input.refreshToken) : undefined,
    tokenType: input.tokenType ?? "Bearer",
    scope: input.scope ?? "",
    expiresAtMs: nowMs + Math.max(1, input.expiresInSec) * 1000,
  };
}

export function isTokenExpiringSoon(
  token: Pick<StoredOAuthToken, "expiresAtMs">,
  leewayMs = 60_000,
  nowMs = Date.now(),
): boolean {
  return token.expiresAtMs - leewayMs <= nowMs;
}

export function unsealAccessToken(token: Pick<StoredOAuthToken, "accessTokenEnc">): string {
  return decryptSecret(token.accessTokenEnc);
}
