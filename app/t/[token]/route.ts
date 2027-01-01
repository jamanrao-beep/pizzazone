import { NextRequest, NextResponse } from "next/server";
import { getOriginFromRequest } from "@/lib/env";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security";
import {
  getTableSessionCookieOptions,
  mintTableSessionCookieValue,
} from "@/lib/table-session";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/t/[token]">,
) {
  const ip = getClientIpFromHeaders(request.headers);
  const limit = checkRateLimit(`qr-scan:${ip}`, 40, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many QR scan attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const { token } = await ctx.params;
  const minted = mintTableSessionCookieValue(token);
  const origin = getOriginFromRequest(request);

  if (!minted) {
    // Redirect cleanly without exposing whether the token ever existed or internal IDs
    const redirectUrl = new URL("/?qr=invalid", origin);
    const res = NextResponse.redirect(redirectUrl, { status: 302 });
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  // Strip opaque token from browser URL immediately and store signed HttpOnly session cookie
  const redirectUrl = new URL("/", origin);
  const res = NextResponse.redirect(redirectUrl, { status: 302 });
  res.cookies.set(
    getTableSessionCookieOptions(minted.maxAge).name,
    minted.cookieValue,
    getTableSessionCookieOptions(minted.maxAge),
  );
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
