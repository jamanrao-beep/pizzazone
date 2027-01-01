import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbHandleForTests } from "@/lib/db";
import { getDatabasePath } from "@/lib/env";
import { getNotificationChannelStatuses } from "@/lib/notifications";
import { encryptToken, decryptToken, hashPassword, verifyPassword } from "@/lib/security";
import { getRestaurantSettings, saveRestaurantSettings } from "@/lib/settings";
import {
  authenticateStaffCredentials,
  createInitialStaffUser,
  createStaffSession,
  resolveStaffFromCookieValue,
  revokeStaffSessionByCookieValue,
} from "@/lib/staff-auth";
import {
  listTablesForStaff,
  mintTableSessionCookieValue,
  resolveVerifiedTableFromCookie,
  updateTableRecord,
} from "@/lib/table-session";

describe("security, opaque QR tokens, database, and staff auth", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pizzazone-test-"));
    process.env.DATABASE_PATH = path.join(tmpDir, "test.sqlite");
    process.env.TABLE_QR_SECRET = "test-table-qr-secret-key-at-least-32-chars!";
    process.env.STAFF_SESSION_SECRET = "test-staff-session-secret-key-at-least-32-chars!";
    resetDbHandleForTests();
    getDb();
  });

  afterEach(() => {
    resetDbHandleForTests();
    delete process.env.DATABASE_PATH;
    delete process.env.TABLE_QR_SECRET;
    delete process.env.STAFF_SESSION_SECRET;
    delete process.env.RESEND_API_KEY;
    delete process.env.ALERT_EMAIL_FROM;
    delete process.env.ALERT_EMAIL_TO;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("seeds 12 tables with unique opaque tokens and validates them server-side", () => {
    const tables = listTablesForStaff();
    expect(tables).toHaveLength(12);
    const tokens = new Set(tables.map((t) => t.token));
    expect(tokens.size).toBe(12);

    const table04 = tables.find((t) => t.label === "Table 04");
    expect(table04).toBeDefined();

    const minted = mintTableSessionCookieValue(table04!.token);
    expect(minted).not.toBeNull();
    expect(minted!.table.tableLabel).toBe("Table 04");

    const resolved = resolveVerifiedTableFromCookie(minted!.cookieValue);
    expect(resolved?.tableLabel).toBe("Table 04");

    // Reject forged cookie signature
    const tampered = minted!.cookieValue.slice(0, -2) + "xx";
    expect(resolveVerifiedTableFromCookie(tampered)).toBeNull();

    // Reject guessed table number token
    expect(mintTableSessionCookieValue("table=04")).toBeNull();
    expect(mintTableSessionCookieValue("04")).toBeNull();
  });

  it("immediately invalidates old QR tokens and cookies when a table token is rotated", () => {
    const table01 = listTablesForStaff()[0];
    const oldMinted = mintTableSessionCookieValue(table01.token);
    expect(oldMinted).not.toBeNull();

    const updated = updateTableRecord(table01.id, { rotateToken: true });
    expect(updated).not.toBeNull();
    expect(updated!.token).not.toBe(table01.token);

    // Old QR token and old session cookie must both fail immediately
    expect(mintTableSessionCookieValue(table01.token)).toBeNull();
    expect(resolveVerifiedTableFromCookie(oldMinted!.cookieValue)).toBeNull();

    // New rotated token works cleanly
    const newMinted = mintTableSessionCookieValue(updated!.token);
    expect(newMinted?.table.tableLabel).toBe(table01.label);
  });

  it("rejects paused/inactive table QR tokens", () => {
    const table02 = listTablesForStaff()[1];
    const minted = mintTableSessionCookieValue(table02.token);
    expect(minted).not.toBeNull();

    updateTableRecord(table02.id, { isActive: false });
    expect(mintTableSessionCookieValue(table02.token)).toBeNull();
    expect(resolveVerifiedTableFromCookie(minted!.cookieValue)).toBeNull();
  });

  it("encrypts and decrypts tokens reliably with AES-256-GCM", () => {
    const secret = process.env.TABLE_QR_SECRET!;
    const raw = "opaque-sample-token-123456";
    const cipher = encryptToken(raw, secret);
    expect(cipher).not.toContain(raw);
    expect(decryptToken(cipher, secret)).toBe(raw);
  });

  it("hashes staff passwords with scrypt and supports DB-backed session revocation", () => {
    const hash = hashPassword("StrongPizzaPass#99");
    expect(verifyPassword("StrongPizzaPass#99", hash)).toBe(true);
    expect(verifyPassword("wrong", hash)).toBe(false);

    const created = createInitialStaffUser({
      username: "manager",
      displayName: "Begumpet Manager",
      password: "StrongPizzaPass#99",
    });

    const authed = authenticateStaffCredentials("MANAGER", "StrongPizzaPass#99");
    expect(authed?.id).toBe(created.id);
    expect(authenticateStaffCredentials("manager", "bad")).toBeNull();

    const session = createStaffSession(created.id);
    const resolved = resolveStaffFromCookieValue(session.cookieValue);
    expect(resolved?.username).toBe("manager");

    revokeStaffSessionByCookieValue(session.cookieValue);
    expect(resolveStaffFromCookieValue(session.cookieValue)).toBeNull();
  });

  it("never invents a Google Review URL when unconfigured and persists updates safely", () => {
    const initial = getRestaurantSettings();
    expect(initial.googleReviewUrl).toBe("");
    expect(initial.googleReviewUrlSource).toBe("unconfigured");

    const updated = saveRestaurantSettings({
      googleReviewUrl: "https://g.page/r/pizzazone-test/review",
      restaurantName: "Pizza Zone, Begumpet",
    });
    expect(updated.googleReviewUrl).toBe("https://g.page/r/pizzazone-test/review");
    expect(updated.googleReviewUrlSource).toBe("database");
  });

  it("reports missing notification channel env vars accurately instead of faking delivery", () => {
    const channels = getNotificationChannelStatuses();
    const dashboard = channels.find((c) => c.id === "dashboard");
    const email = channels.find((c) => c.id === "email");
    expect(dashboard?.status).toBe("active");
    expect(email?.status).toBe("not_configured");
    expect(email?.missingEnvVars).toContain("RESEND_API_KEY");
  });

  it("uses os.tmpdir() instead of read-only project .data when running on Vercel", () => {
    const prevDbPath = process.env.DATABASE_PATH;
    const prevVercel = process.env.VERCEL;
    delete process.env.DATABASE_PATH;
    process.env.VERCEL = "1";
    try {
      const resolved = getDatabasePath();
      expect(resolved).toContain(os.tmpdir());
      expect(resolved).toContain("pizzazone.sqlite");
    } finally {
      if (prevDbPath === undefined) {
        delete process.env.DATABASE_PATH;
      } else {
        process.env.DATABASE_PATH = prevDbPath;
      }
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
    }
  });
});
