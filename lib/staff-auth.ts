import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { getStaffSessionSecret, isSecureCookieRequired } from "./env";
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signPayload,
  timingSafeEqualHex,
  timingSafeEqualString,
  verifyPassword,
  verifySignedPayload,
} from "./security";

export const STAFF_SESSION_COOKIE_NAME = "pz_staff_session";
const STAFF_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

interface StaffSessionClaims extends Record<string, unknown> {
  v: 1;
  sid: string;
  exp: number;
}

export interface StaffUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

export function getStaffUserCount(): number {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as count FROM staff_users").get();
  return Number(row?.count ?? 0);
}

export function isSetupTokenRequired(): boolean {
  return Boolean(process.env.STAFF_SETUP_TOKEN?.trim()) || process.env.NODE_ENV === "production";
}

export function canPerformInitialSetup(providedToken: string | undefined, isLocalHost: boolean): {
  allowed: boolean;
  reason?: string;
} {
  if (getStaffUserCount() > 0) {
    return { allowed: false, reason: "Staff account is already configured. Please sign in." };
  }

  const configuredToken = process.env.STAFF_SETUP_TOKEN?.trim();
  if (configuredToken) {
    if (!providedToken || !timingSafeEqualString(providedToken.trim(), configuredToken)) {
      return { allowed: false, reason: "Valid STAFF_SETUP_TOKEN is required to create the first admin account." };
    }
    return { allowed: true };
  }

  if (process.env.NODE_ENV === "production" && !isLocalHost) {
    return {
      allowed: false,
      reason:
        "Production initial setup requires STAFF_SETUP_TOKEN or STAFF_INITIAL_USERNAME / STAFF_INITIAL_PASSWORD environment variables.",
    };
  }

  return { allowed: true };
}

export function createInitialStaffUser(input: {
  username: string;
  displayName: string;
  password: string;
}): StaffUser {
  const db = getDb();
  const id = crypto.randomUUID();
  const username = input.username.trim().toLowerCase();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO staff_users (id, username, display_name, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, 'admin', ?)
  `).run(id, username, input.displayName.trim(), hashPassword(input.password), now);

  return {
    id,
    username,
    displayName: input.displayName.trim(),
    role: "admin",
  };
}

export function authenticateStaffCredentials(username: string, password: string): StaffUser | null {
  const db = getDb();
  const normalized = username.trim().toLowerCase();
  const row = db
    .prepare("SELECT id, username, display_name, password_hash, role FROM staff_users WHERE username = ?")
    .get(normalized);

  if (!row) return null;
  if (!verifyPassword(password, String(row.password_hash))) return null;

  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: String(row.role),
  };
}

export function createStaffSession(userId: string): {
  cookieValue: string;
  maxAge: number;
} {
  const db = getDb();
  const nowMs = Date.now();
  const expiresAtIso = new Date(nowMs + STAFF_SESSION_TTL_SECONDS * 1000).toISOString();
  const sessionId = crypto.randomUUID();
  const rawToken = generateOpaqueToken(32);

  // Clean up expired sessions opportunistically
  db.prepare("DELETE FROM staff_sessions WHERE expires_at <= ?").run(new Date(nowMs).toISOString());

  db.prepare(`
    INSERT INTO staff_sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(sessionId, userId, sha256Hex(rawToken), expiresAtIso, new Date(nowMs).toISOString());

  const claims: StaffSessionClaims = {
    v: 1,
    sid: rawToken,
    exp: Math.floor(nowMs / 1000) + STAFF_SESSION_TTL_SECONDS,
  };

  return {
    cookieValue: signPayload(claims, getStaffSessionSecret()),
    maxAge: STAFF_SESSION_TTL_SECONDS,
  };
}

export function getStaffCookieOptions(maxAge = STAFF_SESSION_TTL_SECONDS) {
  return {
    name: STAFF_SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureCookieRequired(),
    path: "/",
    maxAge,
  };
}

export function resolveStaffFromCookieValue(cookieValue: string | undefined): StaffUser | null {
  if (!cookieValue) return null;

  const claims = verifySignedPayload<StaffSessionClaims>(cookieValue, getStaffSessionSecret());
  if (!claims || claims.v !== 1 || typeof claims.sid !== "string") {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp <= nowSec) {
    return null;
  }

  const tokenHash = sha256Hex(claims.sid);
  const db = getDb();
  const row = db
    .prepare(`
      SELECT s.token_hash, s.expires_at, u.id, u.username, u.display_name, u.role
      FROM staff_sessions s
      JOIN staff_users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash);

  if (!row) return null;
  if (!timingSafeEqualHex(tokenHash, String(row.token_hash))) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    db.prepare("DELETE FROM staff_sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: String(row.role),
  };
}

export function revokeStaffSessionByCookieValue(cookieValue: string | undefined): void {
  if (!cookieValue) return;
  const claims = verifySignedPayload<StaffSessionClaims>(cookieValue, getStaffSessionSecret());
  if (!claims || typeof claims.sid !== "string") return;
  const db = getDb();
  db.prepare("DELETE FROM staff_sessions WHERE token_hash = ?").run(sha256Hex(claims.sid));
}

export async function getCurrentStaff(): Promise<StaffUser | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  return resolveStaffFromCookieValue(value);
}
