import crypto from "node:crypto";
import { getDb } from "./db";
import { getTableQrSecret, isSecureCookieRequired } from "./env";
import {
  decryptToken,
  encryptToken,
  generateOpaqueToken,
  sha256Hex,
  signPayload,
  timingSafeEqualHex,
  verifySignedPayload,
} from "./security";

export const TABLE_SESSION_COOKIE_NAME = "pz_table_session";
const TABLE_SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 hours

interface TableSessionClaims extends Record<string, unknown> {
  v: 1;
  tid: string;
  th: string; // first 16 hex chars of active token_hash so rotation immediately revokes old cookies!
  iat: number;
  exp: number;
  n: string;
}

export interface VerifiedTableContext {
  tableId: string;
  tableLabel: string;
  section: string;
}

export function findActiveTableByOpaqueToken(opaqueToken: string): VerifiedTableContext | null {
  const cleaned = opaqueToken.trim();
  if (cleaned.length < 16 || cleaned.length > 128) return null;

  const candidateHash = sha256Hex(cleaned);
  const db = getDb();
  const row = db
    .prepare("SELECT id, label, section, token_hash, is_active FROM tables WHERE token_hash = ?")
    .get(candidateHash);

  if (!row || Number(row.is_active) !== 1) {
    return null;
  }

  const storedHash = String(row.token_hash);
  if (!timingSafeEqualHex(candidateHash, storedHash)) {
    return null;
  }

  return {
    tableId: String(row.id),
    tableLabel: String(row.label),
    section: String(row.section ?? "Main Dining"),
  };
}

export function mintTableSessionCookieValue(opaqueToken: string): {
  cookieValue: string;
  table: VerifiedTableContext;
  maxAge: number;
} | null {
  const cleaned = opaqueToken.trim();
  const candidateHash = sha256Hex(cleaned);
  const table = findActiveTableByOpaqueToken(cleaned);
  if (!table) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const claims: TableSessionClaims = {
    v: 1,
    tid: table.tableId,
    th: candidateHash.slice(0, 16),
    iat: nowSec,
    exp: nowSec + TABLE_SESSION_TTL_SECONDS,
    n: crypto.randomBytes(8).toString("hex"),
  };

  return {
    cookieValue: signPayload(claims, getTableQrSecret()),
    table,
    maxAge: TABLE_SESSION_TTL_SECONDS,
  };
}

export function resolveVerifiedTableFromCookie(
  cookieValue: string | undefined,
): VerifiedTableContext | null {
  if (!cookieValue) return null;

  const claims = verifySignedPayload<TableSessionClaims>(cookieValue, getTableQrSecret());
  if (!claims) return null;
  if (claims.v !== 1 || typeof claims.tid !== "string" || typeof claims.th !== "string") {
    return null;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp <= nowSec) {
    return null;
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, label, section, token_hash, is_active FROM tables WHERE id = ?")
    .get(claims.tid);

  if (!row || Number(row.is_active) !== 1) {
    return null;
  }

  const activeHashPrefix = String(row.token_hash).slice(0, 16);
  if (!timingSafeEqualHex(claims.th, activeHashPrefix)) {
    return null;
  }

  return {
    tableId: String(row.id),
    tableLabel: String(row.label),
    section: String(row.section ?? "Main Dining"),
  };
}

export function getTableSessionCookieOptions(maxAge = TABLE_SESSION_TTL_SECONDS) {
  return {
    name: TABLE_SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureCookieRequired(),
    path: "/",
    maxAge,
  };
}

export interface AdminTableRecord {
  id: string;
  label: string;
  section: string;
  isActive: boolean;
  token: string;
  createdAt: string;
  rotatedAt: string;
  feedbackCount: number;
  unresolvedAlertCount: number;
}

export function listTablesForStaff(): AdminTableRecord[] {
  const db = getDb();
  const secret = getTableQrSecret();
  const rows = db
    .prepare(`
      SELECT
        t.id,
        t.label,
        t.section,
        t.token_encrypted,
        t.is_active,
        t.created_at,
        t.rotated_at,
        COUNT(f.id) AS feedback_count,
        SUM(CASE WHEN f.classification = 'negative' AND f.staff_status != 'resolved' THEN 1 ELSE 0 END) AS unresolved_alerts
      FROM tables t
      LEFT JOIN feedback f ON f.table_id = t.id
      GROUP BY t.id
      ORDER BY t.label ASC
    `)
    .all();

  return rows.map((row) => {
    let token = "";
    try {
      token = decryptToken(String(row.token_encrypted), secret);
    } catch {
      token = "";
    }
    return {
      id: String(row.id),
      label: String(row.label),
      section: String(row.section ?? "Main Dining"),
      isActive: Number(row.is_active) === 1,
      token,
      createdAt: String(row.created_at),
      rotatedAt: String(row.rotated_at),
      feedbackCount: Number(row.feedback_count ?? 0),
      unresolvedAlertCount: Number(row.unresolved_alerts ?? 0),
    };
  });
}

export function createTableRecord(label: string, section: string): AdminTableRecord {
  const db = getDb();
  const secret = getTableQrSecret();
  const id = crypto.randomUUID();
  const token = generateOpaqueToken(24);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tables (id, label, section, token_hash, token_encrypted, is_active, created_at, rotated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, label.trim(), section.trim() || "Main Dining", sha256Hex(token), encryptToken(token, secret), now, now);

  return {
    id,
    label: label.trim(),
    section: section.trim() || "Main Dining",
    isActive: true,
    token,
    createdAt: now,
    rotatedAt: now,
    feedbackCount: 0,
    unresolvedAlertCount: 0,
  };
}

export function updateTableRecord(
  tableId: string,
  updates: {
    label?: string;
    section?: string;
    isActive?: boolean;
    rotateToken?: boolean;
  },
): AdminTableRecord | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT id, label, section, token_encrypted, is_active, created_at, rotated_at FROM tables WHERE id = ?")
    .get(tableId);

  if (!existing) return null;

  const secret = getTableQrSecret();
  const now = new Date().toISOString();
  const nextLabel = updates.label !== undefined ? updates.label.trim() : String(existing.label);
  const nextSection =
    updates.section !== undefined ? updates.section.trim() || "Main Dining" : String(existing.section);
  const nextIsActive = updates.isActive !== undefined ? (updates.isActive ? 1 : 0) : Number(existing.is_active);

  if (updates.rotateToken) {
    const newToken = generateOpaqueToken(24);
    db.prepare(`
      UPDATE tables
      SET label = ?, section = ?, is_active = ?, token_hash = ?, token_encrypted = ?, rotated_at = ?
      WHERE id = ?
    `).run(nextLabel, nextSection, nextIsActive, sha256Hex(newToken), encryptToken(newToken, secret), now, tableId);
  } else {
    db.prepare(`
      UPDATE tables
      SET label = ?, section = ?, is_active = ?
      WHERE id = ?
    `).run(nextLabel, nextSection, nextIsActive, tableId);
  }

  return listTablesForStaff().find((t) => t.id === tableId) ?? null;
}
