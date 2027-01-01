import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getRestaurantSettings } from "@/lib/settings";
import {
  resolveVerifiedTableFromCookie,
  TABLE_SESSION_COOKIE_NAME,
} from "@/lib/table-session";

export async function GET() {
  const cookieStore = await cookies();
  const tableSession = resolveVerifiedTableFromCookie(
    cookieStore.get(TABLE_SESSION_COOKIE_NAME)?.value,
  );
  const settings = getRestaurantSettings();

  return NextResponse.json(
    {
      restaurantName: settings.restaurantName,
      googleReviewUrl: settings.googleReviewUrl || null,
      table: tableSession
        ? {
            verified: true,
            label: tableSession.tableLabel,
            section: tableSession.section,
          }
        : {
            verified: false,
            label: null,
            section: null,
          },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
