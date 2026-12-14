/**
 * Personal access tokens (long-lived credentials for MCP/IDE use).
 *
 * Browser sessions use short-lived JWTs (12h). An IDE cannot log in through a
 * browser, so it needs a credential the user creates once and pastes into its
 * MCP config. A PAT is `mdk_<43 random chars>`, valid up to 365 days,
 * revocable, and scoped to exactly one account — it authenticates everywhere
 * a session JWT does (REST + MCP over HTTP/SSE/stdio).
 *
 * Only the SHA-256 hash is stored; the plaintext is shown once at creation.
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Prefix that distinguishes a PAT from a JWT at a glance. */
export const PAT_PREFIX = "mdk_";

/** Default lifetime in days when the caller does not pick one. */
export const PAT_DEFAULT_DAYS = 365;

/** Hard ceiling — tokens are long-lived, never immortal. */
export const PAT_MAX_DAYS = 365;

export interface PatRecord {
  id: string;
  name: string;
  /** SHA-256 hex of the secret. The secret itself is never stored. */
  tokenHash: string;
  createdAt: number;
  /** Epoch ms. The token is refused at or past this time. */
  expiresAt: number;
  /** Epoch ms of the last accepted use (throttled writes, approximate). */
  lastUsedAt: number;
}

/** The safe-to-return shape: everything except the hash. */
export type PatMeta = Omit<PatRecord, "tokenHash">;

export const patMeta = (record: PatRecord): PatMeta => ({
  id: record.id,
  name: record.name,
  createdAt: record.createdAt,
  expiresAt: record.expiresAt,
  lastUsedAt: record.lastUsedAt,
});

/** A fresh secret. Cryptographically random; shown once, then unrecoverable. */
export const newPatSecret = (): string =>
  `${PAT_PREFIX}${randomBytes(32).toString("base64url")}`;

export const hashPat = (secret: string): string =>
  createHash("sha256").update(secret, "utf8").digest("hex");

export const isPatFormat = (token: string): boolean =>
  token.startsWith(PAT_PREFIX);

/** Constant-time comparison of two hex hashes. */
export const patHashEquals = (a: string, b: string): boolean => {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return (
    left.length === right.length &&
    left.length > 0 &&
    timingSafeEqual(left, right)
  );
};
