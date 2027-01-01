import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getOptionForAnswer, type RatingQuestionId } from "@/lib/feedback-config";
import { getCurrentStaff } from "@/lib/staff-auth";

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function labelFor(questionId: RatingQuestionId, value: unknown): string {
  if (typeof value !== "string") return "";
  return getOptionForAnswer(questionId, value)?.label ?? value;
}

export async function GET(request: NextRequest) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const params = request.nextUrl.searchParams;
  const filterClass = params.get("classification") ?? "all";
  const filterStatus = params.get("status") ?? "all";
  const filterTable = params.get("table") ?? "all";

  const conditions: string[] = [];
  const bindValues: string[] = [];

  if (["positive", "average", "negative"].includes(filterClass)) {
    conditions.push("classification = ?");
    bindValues.push(filterClass);
  }
  if (["new", "acknowledged", "resolved"].includes(filterStatus)) {
    conditions.push("staff_status = ?");
    bindValues.push(filterStatus);
  }
  if (filterStatus === "unresolved") {
    conditions.push("staff_status != 'resolved'");
  }
  if (filterTable === "walk_in") {
    conditions.push("table_verified = 0");
  } else if (filterTable !== "all" && filterTable.trim()) {
    conditions.push("table_label_snapshot = ?");
    bindValues.push(filterTable.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db
    .prepare(`
      SELECT *
      FROM feedback
      ${whereClause}
      ORDER BY
        CASE WHEN classification = 'negative' AND staff_status != 'resolved' THEN 0 ELSE 1 END,
        created_at DESC
      LIMIT 200
    `)
    .all(...bindValues);

  const items = rows.map((row) => ({
    id: String(row.id),
    tableLabel: row.table_label_snapshot ? String(row.table_label_snapshot) : "Walk-in",
    tableVerified: Number(row.table_verified) === 1,
    classification: String(row.classification) as "positive" | "average" | "negative",
    averageScore: Number(row.average_score ?? 0),
    negativeCount: Number(row.negative_count ?? 0),
    negativeAreas: safeParseJson<string[]>(row.negative_areas_json, []),
    answers: {
      foodExperience: {
        value: String(row.food_experience),
        label: labelFor("foodExperience", row.food_experience),
      },
      foodQuality: {
        value: String(row.food_quality),
        label: labelFor("foodQuality", row.food_quality),
      },
      serviceExperience: {
        value: String(row.service_experience),
        label: labelFor("serviceExperience", row.service_experience),
      },
      staffBehaviour: {
        value: String(row.staff_behaviour),
        label: labelFor("staffBehaviour", row.staff_behaviour),
      },
      waitingTime: {
        value: String(row.waiting_time),
        label: labelFor("waitingTime", row.waiting_time),
      },
      ambience: {
        value: String(row.ambience),
        label: labelFor("ambience", row.ambience),
      },
      valueForMoney: {
        value: String(row.value_for_money),
        label: labelFor("valueForMoney", row.value_for_money),
      },
    },
    suggestions: safeParseJson<string[]>(row.suggestions_json, []),
    comments: String(row.comments ?? ""),
    staffStatus: String(row.staff_status ?? "new") as "new" | "acknowledged" | "resolved",
    staffNote: String(row.staff_note ?? ""),
    notificationStatus: String(row.notification_status ?? "not_needed"),
    notificationDetails: safeParseJson<
      Array<{ channel: string; status: string; detail: string }>
    >(row.notification_details_json, []),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));

  const summaryRow = db
    .prepare(`
      SELECT
        COUNT(*) AS total_count,
        SUM(CASE WHEN classification = 'positive' THEN 1 ELSE 0 END) AS positive_count,
        SUM(CASE WHEN classification = 'average' THEN 1 ELSE 0 END) AS average_count,
        SUM(CASE WHEN classification = 'negative' THEN 1 ELSE 0 END) AS negative_count,
        SUM(CASE WHEN classification = 'negative' AND staff_status != 'resolved' THEN 1 ELSE 0 END) AS active_alerts,
        AVG(average_score) AS avg_score
      FROM feedback
    `)
    .get();

  const totalCount = Number(summaryRow?.total_count ?? 0);
  const positiveCount = Number(summaryRow?.positive_count ?? 0);
  const averageCount = Number(summaryRow?.average_count ?? 0);
  const negativeCount = Number(summaryRow?.negative_count ?? 0);

  const tableRows = db
    .prepare(`
      SELECT DISTINCT table_label_snapshot AS label
      FROM feedback
      WHERE table_label_snapshot IS NOT NULL
      ORDER BY table_label_snapshot ASC
    `)
    .all();

  return NextResponse.json(
    {
      items,
      stats: {
        totalCount,
        positiveCount,
        averageCount,
        negativeCount,
        activeAlerts: Number(summaryRow?.active_alerts ?? 0),
        avgScore:
          totalCount > 0
            ? Math.round(Number(summaryRow?.avg_score ?? 0) * 100) / 100
            : 0,
        positiveRate:
          totalCount > 0 ? Math.round((positiveCount / totalCount) * 100) : 0,
      },
      tableOptions: tableRows.map((r) => String(r.label)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
