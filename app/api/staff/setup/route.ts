import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIpFromHeaders,
  isLocalRequestHost,
} from "@/lib/security";
import {
  canPerformInitialSetup,
  createInitialStaffUser,
  createStaffSession,
  getStaffCookieOptions,
} from "@/lib/staff-auth";
import { staffSetupSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const limit = checkRateLimit(`staff-setup:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many setup attempts. Please wait a minute." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = staffSetupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid setup details." },
      { status: 400 },
    );
  }

  const isLocal = isLocalRequestHost(request.headers.get("host"));
  const allowedCheck = canPerformInitialSetup(parsed.data.setupToken, isLocal);
  if (!allowedCheck.allowed) {
    return NextResponse.json({ error: allowedCheck.reason ?? "Setup not allowed." }, { status: 403 });
  }

  try {
    const user = createInitialStaffUser({
      username: parsed.data.username,
      displayName: parsed.data.displayName,
      password: parsed.data.password,
    });
    const session = createStaffSession(user.id);
    const res = NextResponse.json({ ok: true, user }, { status: 201 });
    const cookieOpts = getStaffCookieOptions(session.maxAge);
    res.cookies.set(cookieOpts.name, session.cookieValue, cookieOpts);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Could not create staff account (it may already exist)." },
      { status: 409 },
    );
  }
}
