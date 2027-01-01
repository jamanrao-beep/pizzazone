import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getStaffCookieOptions,
  revokeStaffSessionByCookieValue,
  STAFF_SESSION_COOKIE_NAME,
} from "@/lib/staff-auth";

export async function POST() {
  const cookieStore = await cookies();
  revokeStaffSessionByCookieValue(cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(STAFF_SESSION_COOKIE_NAME, "", getStaffCookieOptions(0));
  return res;
}
