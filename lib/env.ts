import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

interface DevSecrets {
  tableQrSecret: string;
  staffSessionSecret: string;
}

let cachedDevSecrets: DevSecrets | null = null;

function getDataDir(): string {
  const customDbPath = process.env.DATABASE_PATH?.trim();
  if (customDbPath && customDbPath !== ":memory:") {
    return path.dirname(path.resolve(customDbPath));
  }
  return path.join(process.cwd(), ".data");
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
    // Allow build-time imports without crashing if called lazily only at request time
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

export function getStaffSessionSecret(): string {
  return requireOrDevSecret("STAFF_SESSION_SECRET");
}

export function getDatabasePath(): string {
  const custom = process.env.DATABASE_PATH?.trim();
  if (custom) {
    return custom === ":memory:" ? ":memory:" : path.resolve(custom);
  }
  const dir = path.join(process.cwd(), ".data");
  fs.mkdirSync(dir, { recursive: true });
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
  const appUrl = process.env.APP_PUBLIC_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) {
    return true;
  }
  return process.env.NODE_ENV === "production" && Boolean(appUrl?.startsWith("https://"));
}
