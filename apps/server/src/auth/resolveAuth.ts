import type { FastifyRequest } from "fastify";
import { DEMO_PLAYER_ID } from "../db/repositories.js";
import { verifySessionToken } from "./tokens.js";

export interface AuthContext {
  playerId: string;
  username: string | null;
  isDemo: boolean;
}

/**
 * Resolves the acting player from Bearer JWT.
 * Falls back to demo player when unauthenticated (local play without GitHub).
 */
export async function resolveAuth(request: FastifyRequest): Promise<AuthContext> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return { playerId: DEMO_PLAYER_ID, username: "demo-dev", isDemo: true };
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return { playerId: DEMO_PLAYER_ID, username: "demo-dev", isDemo: true };
  }

  try {
    const claims = await verifySessionToken(token);
    return {
      playerId: claims.playerId,
      username: claims.username,
      isDemo: false,
    };
  } catch {
    return { playerId: DEMO_PLAYER_ID, username: "demo-dev", isDemo: true };
  }
}

export async function requireAuth(request: FastifyRequest): Promise<AuthContext> {
  const auth = await resolveAuth(request);
  if (auth.isDemo) {
    const err = new Error("Authentication required");
    (err as Error & { statusCode: number; code: string }).statusCode = 401;
    (err as Error & { code: string }).code = "UNAUTHORIZED";
    throw err;
  }
  return auth;
}
