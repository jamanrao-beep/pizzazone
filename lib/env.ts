import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

interface DevSecrets {
  tableQrSecret: string;
  staffSessionSecret: string;
}

let cachedDevSecrets: DevSecrets | null = null;

function isReadOnlyServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT,
  );
}

function isReadOnlyFsError(err: unknown): boolean {
  if (!err || typeof err !== "object" || !("code" in err)) return false;
  const code = (err as { code?: string }).code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

function ensureWritableDir(preferredDir: string): string {
  try {
    fs.mkdirSync(preferredDir, { recursive: true });
    return preferredDir;
  } catch (err) {
    if (!isReadOnlyFsError(err)) {
      throw err;
    }
    const fallbackDir = path.join(os.tmpdir(), "pizzazone");
    fs.mkdirSync(fallbackDir, { recursive: true });
    return fallbackDir;
  }
}

function getDataDir(): string {
  const customDbPath = process.env.DATABASE_PATH?.trim();
  if (customDbPath && customDbPath !== ":memory:") {
    return ensureWritableDir(path.dirname(path.resolve(customDbPath)));
  }
  if (isReadOnlyServerlessRuntime()) {
    return ensureWritableDir(path.join(os.tmpdir(), "pizzazone"));
  }
  return ensureWritableDir(path.join(process.cwd(), ".data"));
}

function loadOrCreateDevSecrets(): DevSecrets {
  if (cachedDevSecrets) return cachedDevSecrets;

  const dataDir = getDataDir();
  const secretsPath = path.join(dataDir, "dev-secrets.json");

  if (fs.existsSync(secretsPath)) {
    const parsed = JSON.parse(fs.readFileSync(secretsPath, "utf8")) as Partial<DevSecrets>;
    if (
      typeof parsed.tableQrSecret === "string" &&
      parsed.tableQrSecret.length >= 32 &&
      typeof parsed.staffSessionSecret === "string" &&
      parsed.staffSessionSecret.length >= 32
    ) {
      cachedDevSecrets = {
        tableQrSecret: parsed.tableQrSecret,
        staffSessionSecret: parsed.staffSessionSecret,
      };
      return cachedDevSecrets;
    }
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const generated: DevSecrets = {
    tableQrSecret: crypto.randomBytes(32).toString("base64url"),
    staffSessionSecret: crypto.randomBytes(32).toString("base64url"),
  };
  fs.writeFileSync(secretsPath, JSON.stringify(generated, null, 2), {
    mode: 0o600,
    encoding: "utf8",
  });
  cachedDevSecrets = generated;
  return generated;
}

function requireOrDevSecret(envName: "TABLE_QR_SECRET" | "STAFF_SESSION_SECRET"): string {
  const fromEnv = process.env[envName]?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `Missing required environment variable ${envName} (must be at least 16 characters in production).`,
    );
  }

  const devSecrets = loadOrCreateDevSecrets();
  return envName === "TABLE_QR_SECRET"
    ? devSecrets.tableQrSecret
    : devSecrets.staffSessionSecret;
}

export function getTableQrSecret(): string {
  return requireOrDevSecret("TABLE_QR_SECRET");
}

export function hasTableQrSecretConfigured(): boolean {
  const fromEnv = process.env.TABLE_QR_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return true;
  return process.env.NODE_ENV !== "production";
}

export function getStaffSessionSecret(): string {
  return requireOrDevSecret("STAFF_SESSION_SECRET");
}

export function getDatabasePath(): string {
  const custom = process.env.DATABASE_PATH?.trim();
  if (custom) {
    if (custom === ":memory:") return ":memory:";
    const resolved = path.resolve(custom);
    const dir = ensureWritableDir(path.dirname(resolved));
    return path.join(/*turbopackIgnore: true*/ dir, path.basename(resolved));
  }
  const dir = getDataDir();
  return path.join(dir, "pizzazone.sqlite");
}

export function getPublicAppUrl(fallbackOrigin?: string): string {
  const configured = process.env.APP_PUBLIC_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (fallbackOrigin) {
    return fallbackOrigin.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function getOriginFromRequest(request: {
  headers: Headers;
  nextUrl: { origin: string; protocol: string };
}): string {
  const configured = process.env.APP_PUBLIC_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const protoHeader = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = protoHeader || request.nextUrl.protocol.replace(":", "") || "http";
  if (host) {
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

export function isSecureCookieRequired(): boolean {
  if (process.env.FORCE_INSECURE_COOKIES === "true") {
    return false;
  }
  if (process.env.VERCEL === "1") {
    return true;
  }
  const appUrl = process.env.APP_PUBLIC_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) {
    return true;
  }
  return process.env.NODE_ENV === "production" && Boolean(appUrl?.startsWith("https://"));
}
