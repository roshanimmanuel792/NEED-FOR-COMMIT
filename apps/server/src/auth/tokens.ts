/**
 * Session JWT + encrypted OAuth token helpers.
 * docs/API.md — Bearer JWT; docs/DATABASE.md — never store raw OAuth tokens unencrypted.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

const TOKEN_TTL = "7d";

export interface SessionClaims {
  playerId: string;
  username: string;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "change-me-in-production") {
    // Dev-safe fallback — still set JWT_SECRET in real deploys
    return new TextEncoder().encode("nfc-dev-jwt-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

function deriveAesKey(): Buffer {
  const secret = process.env.JWT_SECRET ?? "nfc-dev-jwt-secret-change-me";
  return createHash("sha256").update(`nfc-oauth:${secret}`).digest();
}

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({ username: claims.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.playerId)
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionClaims> {
  const { payload } = await jwtVerify(token, getJwtSecret());
  const playerId = payload.sub;
  const username = payload.username;
  if (!playerId || typeof username !== "string") {
    throw new Error("Invalid session token");
  }
  return { playerId, username };
}

/** Encrypt access token for github_accounts.oauth_reference */
export function encryptOAuthToken(accessToken: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(accessToken, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptOAuthToken(payload: string): string {
  const buf = Buffer.from(payload, "base64url");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", deriveAesKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function createOAuthState(): string {
  return randomBytes(16).toString("hex");
}
