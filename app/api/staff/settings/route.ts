import { NextRequest, NextResponse } from "next/server";
import {
  dispatchNegativeFeedbackAlerts,
  getNotificationChannelStatuses,
} from "@/lib/notifications";
import { getRestaurantSettings, saveRestaurantSettings } from "@/lib/settings";
import { getCurrentStaff } from "@/lib/staff-auth";
import { updateSettingsSchema } from "@/lib/validation";

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = getRestaurantSettings();
  const channels = getNotificationChannelStatuses();

  return NextResponse.json(
    {
      settings,
      channels,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
      { status: 400 },
    );
  }

  const updated = saveRestaurantSettings(parsed.data);
  return NextResponse.json({
    ok: true,
    settings: updated,
    channels: getNotificationChannelStatuses(),
  });
}

export async function POST() {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await dispatchNegativeFeedbackAlerts({
    feedbackId: "test-alert",
    tableLabel: "Table 01",
    tableVerified: true,
    classification: "negative",
    averageScore: 2.0,
    negativeAreas: ["Service", "Wait Time"],
    foodRating: "Good.",
    foodQuality: "Good.",
    serviceRating: "A little slow.",
    staffRating: "Friendly.",
    waitingTimeRating: "Too slow.",
    ambienceRating: "Really nice.",
    valueRating: "Average.",
    suggestions: ["Faster service."],
    comments: "This is a test alert sent from Pizza Zone Staff Settings.",
    submittedAt: new Date().toISOString(),
    isTest: true,
  });

  return NextResponse.json({
    ok: true,
    ...result,
  });
}
