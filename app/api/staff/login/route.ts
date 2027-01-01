import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security";
import {
  authenticateStaffCredentials,
  createStaffSession,
  getStaffCookieOptions,
} from "@/lib/staff-auth";
import { staffLoginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const limit = checkRateLimit(`staff-login:${ip}`, 12, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = staffLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter both username and password." }, { status: 400 });
  }

  const user = authenticateStaffCredentials(parsed.data.username, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  const session = createStaffSession(user.id);
  const res = NextResponse.json({ ok: true, user });
  const cookieOpts = getStaffCookieOptions(session.maxAge);
  res.cookies.set(cookieOpts.name, session.cookieValue, cookieOpts);
  return res;
}
