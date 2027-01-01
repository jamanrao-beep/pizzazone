import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { classifyFeedback } from "@/lib/feedback-config";
import { dispatchNegativeFeedbackAlerts } from "@/lib/notifications";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security";
import {
  resolveVerifiedTableFromCookie,
  TABLE_SESSION_COOKIE_NAME,
} from "@/lib/table-session";
import { feedbackSubmissionSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const limit = checkRateLimit(`feedback-submit:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "You've sent a few responses recently. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = feedbackSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please review your answers and try again.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  const { submissionId, answers, comments, suggestions } = parsed.data;
  const db = getDb();

  // Idempotency guard so accidental double-taps return the original result safely
  const existing = db
    .prepare("SELECT id, classification, notification_status FROM feedback WHERE submission_id = ?")
    .get(submissionId);

  if (existing) {
    return NextResponse.json(
      {
        ok: true,
        duplicate: true,
        feedbackId: String(existing.id),
        classification: String(existing.classification),
        notificationStatus: String(existing.notification_status),
      },
      { status: 200 },
    );
  }

  // CRITICAL: Resolve table strictly from HttpOnly signed session cookie — NEVER from request body or query params!
  const cookieStore = await cookies();
  const verifiedTable = resolveVerifiedTableFromCookie(
    cookieStore.get(TABLE_SESSION_COOKIE_NAME)?.value,
  );

  const classified = classifyFeedback(answers);
  const feedbackId = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanComments = comments.trim();

  let notificationStatus = "not_needed";
  let notificationDetailsJson = "{}";

  // Insert first so the staff live dashboard immediately reflects the row
  db.prepare(`
    INSERT INTO feedback (
      id,
      submission_id,
      table_id,
      table_label_snapshot,
      table_verified,
      food_experience,
      food_quality,
      service_experience,
      staff_behaviour,
      waiting_time,
      ambience,
      value_for_money,
      average_score,
      negative_count,
      negative_areas_json,
      classification,
      suggestions_json,
      comments,
      staff_status,
      staff_note,
      notification_status,
      notification_details_json,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', '', ?, ?, ?, ?)
  `).run(
    feedbackId,
    submissionId,
    verifiedTable ? verifiedTable.tableId : null,
    verifiedTable ? verifiedTable.tableLabel : null,
    verifiedTable ? 1 : 0,
    answers.foodExperience,
    answers.foodQuality,
    answers.serviceExperience,
    answers.staffBehaviour,
    answers.waitingTime,
    answers.ambience,
    answers.valueForMoney,
    classified.averageScore,
    classified.negativeCount,
    JSON.stringify(classified.negativeAreas),
    classified.classification,
    JSON.stringify(suggestions),
    cleanComments,
    classified.classification === "negative" ? "dashboard_only" : "not_needed",
    notificationDetailsJson,
    now,
    now,
  );

  if (classified.classification === "negative") {
    const dispatched = await dispatchNegativeFeedbackAlerts({
      feedbackId,
      tableLabel: verifiedTable?.tableLabel ?? "Walk-in",
      tableVerified: Boolean(verifiedTable),
      classification: classified.classification,
      averageScore: classified.averageScore,
      negativeAreas: classified.negativeAreas,
      foodRating: classified.optionLabels.foodExperience,
      foodQuality: classified.optionLabels.foodQuality,
      serviceRating: classified.optionLabels.serviceExperience,
      staffRating: classified.optionLabels.staffBehaviour,
      waitingTimeRating: classified.optionLabels.waitingTime,
      ambienceRating: classified.optionLabels.ambience,
      valueRating: classified.optionLabels.valueForMoney,
      suggestions,
      comments: cleanComments,
      submittedAt: now,
    });

    notificationStatus = dispatched.overallStatus;
    notificationDetailsJson = JSON.stringify(dispatched.results);

    db.prepare(`
      UPDATE feedback
      SET notification_status = ?, notification_details_json = ?, updated_at = ?
      WHERE id = ?
    `).run(notificationStatus, notificationDetailsJson, new Date().toISOString(), feedbackId);
  }

  return NextResponse.json(
    {
      ok: true,
      feedbackId,
      classification: classified.classification,
      notificationStatus,
      tableLabel: verifiedTable?.tableLabel ?? null,
      tableVerified: Boolean(verifiedTable),
    },
    { status: 201 },
  );
}
