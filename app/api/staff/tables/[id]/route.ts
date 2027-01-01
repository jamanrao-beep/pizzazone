import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { getOriginFromRequest } from "@/lib/env";
import { getCurrentStaff } from "@/lib/staff-auth";
import { updateTableRecord } from "@/lib/table-session";
import { updateTableSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/staff/tables/[id]">,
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

  const parsed = updateTableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid table update." },
      { status: 400 },
    );
  }

  const { id } = await ctx.params;

  try {
    const updated = updateTableRecord(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Table not found." }, { status: 404 });
    }

    const baseUrl = getOriginFromRequest(request);
    const scanUrl = `${baseUrl}/t/${encodeURIComponent(updated.token)}`;
    const qrDataUrl = updated.token
      ? await QRCode.toDataURL(scanUrl, {
          width: 360,
          margin: 2,
          color: { dark: "#3E241B", light: "#FFFFFF" },
          errorCorrectionLevel: "M",
        })
      : "";

    return NextResponse.json({
      ok: true,
      table: {
        id: updated.id,
        label: updated.label,
        section: updated.section,
        isActive: updated.isActive,
        createdAt: updated.createdAt,
        rotatedAt: updated.rotatedAt,
        feedbackCount: updated.feedbackCount,
        unresolvedAlertCount: updated.unresolvedAlertCount,
        tokenPreview: updated.token
          ? `${updated.token.slice(0, 6)}…${updated.token.slice(-4)}`
          : "Unavailable",
        scanUrl,
        qrDataUrl,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not update table (label may already exist)." },
      { status: 409 },
    );
  }
}
