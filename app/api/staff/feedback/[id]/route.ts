import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentStaff } from "@/lib/staff-auth";
import { updateFeedbackStatusSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/staff/feedback/[id]">,
) {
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

  const parsed = updateFeedbackStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 },
    );
  }

  const { id } = await ctx.params;
  const db = getDb();
  const existing = db
    .prepare("SELECT id, staff_status, staff_note FROM feedback WHERE id = ?")
    .get(id);

  if (!existing) {
    return NextResponse.json({ error: "Feedback entry not found." }, { status: 404 });
  }

  const nextStatus = parsed.data.status ?? String(existing.staff_status);
  const nextNote =
    parsed.data.staffNote !== undefined ? parsed.data.staffNote.trim() : String(existing.staff_note);
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE feedback
    SET staff_status = ?, staff_note = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextNote, now, id);

  return NextResponse.json({
    ok: true,
    id,
    staffStatus: nextStatus,
    staffNote: nextNote,
    updatedAt: now,
  });
}
