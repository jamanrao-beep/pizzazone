import crypto from "node:crypto";

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length % 2 !== 0) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOpaqueToken(byteLength = 24): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

function deriveAesKey(secret: string): Buffer {
  return crypto.createHash("sha256").update(`pz-aes-v1:${secret}`, "utf8").digest();
}

export function encryptToken(plaintext: string, secret: string): string {
  const key = deriveAesKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptToken(ciphertext: string, secret: string): string {
  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveAesKey(secret);
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function signPayload(payloadObj: Record<string, unknown>, secret: string): string {
  const body = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifySignedPayload<T extends Record<string, unknown>>(
  signedToken: string,
  secret: string,
): T | null {
  const dotIndex = signedToken.indexOf(".");
  if (dotIndex <= 0) return null;
  const body = signedToken.slice(0, dotIndex);
  const providedSig = signedToken.slice(dotIndex + 1);
  if (!body || !providedSig || providedSig.includes(".")) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("base64url");

  if (!timingSafeEqualString(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return timingSafeEqualHex(derived, hashHex);
  } catch {
    return false;
  }
}

// Lightweight in-memory sliding-window rate limiter per IP / bucket
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = rateBuckets.get(bucketKey) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(bucketKey, active);
    return { allowed: false, retryAfterSeconds };
  }

  active.push(now);
  rateBuckets.set(bucketKey, active);

  // Opportunistic cleanup to bound memory
  if (rateBuckets.size > 5000) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      const pruned = timestamps.filter((ts) => ts > windowStart);
      if (pruned.length === 0) {
        rateBuckets.delete(key);
      } else {
        rateBuckets.set(key, pruned);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

export function isLocalRequestHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[";
}
