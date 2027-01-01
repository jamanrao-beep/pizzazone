import { NextResponse } from "next/server";
import {
  getCurrentStaff,
  getStaffUserCount,
  isSetupTokenRequired,
} from "@/lib/staff-auth";

export async function GET() {
  const user = await getCurrentStaff();
  const needsSetup = getStaffUserCount() === 0;

  return NextResponse.json(
    {
      authenticated: Boolean(user),
      user,
      needsSetup,
      setupTokenRequired: needsSetup ? isSetupTokenRequired() : false,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
