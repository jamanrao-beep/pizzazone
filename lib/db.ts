import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { getDatabasePath, getTableQrSecret, hasTableQrSecretConfigured } from "./env";
import { encryptToken, generateOpaqueToken, hashPassword, sha256Hex } from "./security";

declare global {
  var __pzDbInstance: DatabaseSync | undefined;
  var __pzDbPath: string | undefined;
}

const DEFAULT_TABLE_COUNT = 12;

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS tables (
      id TEXT PRIMARY KEY,
      label TEXT UNIQUE NOT NULL,
      section TEXT NOT NULL DEFAULT 'Main Dining',
      token_hash TEXT UNIQUE NOT NULL,
      token_encrypted TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      rotated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      submission_id TEXT UNIQUE NOT NULL,
      table_id TEXT REFERENCES tables(id) ON DELETE SET NULL,
      table_label_snapshot TEXT,
      table_verified INTEGER NOT NULL DEFAULT 0,
      food_experience TEXT NOT NULL,
      food_quality TEXT NOT NULL,
      service_experience TEXT NOT NULL,
      staff_behaviour TEXT NOT NULL,
      waiting_time TEXT NOT NULL,
      ambience TEXT NOT NULL,
      value_for_money TEXT NOT NULL,
      average_score REAL NOT NULL,
      negative_count INTEGER NOT NULL,
      negative_areas_json TEXT NOT NULL DEFAULT '[]',
      classification TEXT NOT NULL,
      suggestions_json TEXT NOT NULL DEFAULT '[]',
      comments TEXT NOT NULL DEFAULT '',
      staff_status TEXT NOT NULL DEFAULT 'new',
      staff_note TEXT NOT NULL DEFAULT '',
      notification_status TEXT NOT NULL DEFAULT 'not_needed',
      notification_details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_feedback_classification ON feedback(classification);
    CREATE INDEX IF NOT EXISTS idx_feedback_staff_status ON feedback(staff_status);

    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'manager',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_staff_sessions_expires ON staff_sessions(expires_at);

    CREATE TABLE IF NOT EXISTS restaurant_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function seedDefaults(db: DatabaseSync): void {
  const tableCountRow = db.prepare("SELECT COUNT(*) as count FROM tables").get();
  const tableCount = Number(tableCountRow?.count ?? 0);

  if (tableCount === 0 && hasTableQrSecretConfigured()) {
    const secret = getTableQrSecret();
    const now = new Date().toISOString();
    const insertTable = db.prepare(`
      INSERT INTO tables (id, label, section, token_hash, token_encrypted, is_active, created_at, rotated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);

    for (let i = 1; i <= DEFAULT_TABLE_COUNT; i += 1) {
      const num = String(i).padStart(2, "0");
      const label = `Table ${num}`;
      const section = i <= 6 ? "Main Dining" : i <= 10 ? "Family Booths" : "Window Seating";
      const token = generateOpaqueToken(24);
      insertTable.run(
        crypto.randomUUID(),
        label,
        section,
        sha256Hex(token),
        encryptToken(token, secret),
        now,
        now,
      );
    }
  }

  // Optional initial staff admin seeded exclusively from environment variables (never hardcoded!)
  const envUser = process.env.STAFF_INITIAL_USERNAME?.trim();
  const envPass = process.env.STAFF_INITIAL_PASSWORD;
  if (envUser && envPass && envPass.length >= 8) {
    const existingCountRow = db.prepare("SELECT COUNT(*) as count FROM staff_users").get();
    if (Number(existingCountRow?.count ?? 0) === 0) {
      const now = new Date().toISOString();
      db.prepare(`
        INSERT OR IGNORE INTO staff_users (id, username, display_name, password_hash, role, created_at)
        VALUES (?, ?, ?, ?, 'admin', ?)
      `).run(crypto.randomUUID(), envUser.toLowerCase(), envUser, hashPassword(envPass), now);
    }
  }

  // Seed default restaurant name if unset
  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO restaurant_settings (key, value, updated_at)
    VALUES ('restaurant_name', 'Pizza Zone, Begumpet', ?)
  `).run(now);
}

export function getDb(): DatabaseSync {
  const targetPath = getDatabasePath();

  if (globalThis.__pzDbInstance && globalThis.__pzDbPath === targetPath) {
    return globalThis.__pzDbInstance;
  }

  if (globalThis.__pzDbInstance) {
    try {
      globalThis.__pzDbInstance.close();
    } catch {
      // ignore close errors on replaced handles
    }
  }

  const db = new DatabaseSync(targetPath);
  initSchema(db);
  seedDefaults(db);

  globalThis.__pzDbInstance = db;
  globalThis.__pzDbPath = targetPath;
  return db;
}

export function resetDbHandleForTests(): void {
  if (globalThis.__pzDbInstance) {
    try {
      globalThis.__pzDbInstance.close();
    } catch {
      // ignore
    }
    globalThis.__pzDbInstance = undefined;
    globalThis.__pzDbPath = undefined;
  }
}
