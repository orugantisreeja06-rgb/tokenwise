import { randomBytes } from "node:crypto";

/** 8 random bytes -> 11 url-safe chars (64 bits): unguessable, short enough to share. */
export function generateReportId(): string {
  return randomBytes(8).toString("base64url");
}

const ID_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;

/** Validate before any DB lookup so junk paths never reach the database. */
export function isValidReportId(id: unknown): id is string {
  return typeof id === "string" && ID_PATTERN.test(id);
}
