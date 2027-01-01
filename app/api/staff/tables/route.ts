import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { getOriginFromRequest } from "@/lib/env";
import { getCurrentStaff } from "@/lib/staff-auth";
import { createTableRecord, listTablesForStaff } from "@/lib/table-session";
import { createTableSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const baseUrl = getOriginFromRequest(request);
  const tables = listTablesForStaff();

  const enriched = await Promise.all(
    tables.map(async (table) => {
      const scanUrl = `${baseUrl}/t/${encodeURIComponent(table.token)}`;
      const qrDataUrl = table.token
        ? await QRCode.toDataURL(scanUrl, {
            width: 360,
            margin: 2,
            color: {
              dark: "#3E241B",
              light: "#FFFFFF",
            },
            errorCorrectionLevel: "M",
          })
        : "";

      return {
        id: table.id,
        label: table.label,
        section: table.section,
        isActive: table.isActive,
        createdAt: table.createdAt,
        rotatedAt: table.rotatedAt,
        feedbackCount: table.feedbackCount,
        unresolvedAlertCount: table.unresolvedAlertCount,
        tokenPreview: table.token ? `${table.token.slice(0, 6)}…${table.token.slice(-4)}` : "Unavailable",
        scanUrl,
        qrDataUrl,
      };
    }),
  );

  return NextResponse.json(
    {
      baseUrl,
      tables: enriched,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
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

  const parsed = createTableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid table details." },
      { status: 400 },
    );
  }

  try {
    const created = createTableRecord(parsed.data.label, parsed.data.section);
    const baseUrl = getOriginFromRequest(request);
    const scanUrl = `${baseUrl}/t/${encodeURIComponent(created.token)}`;
    const qrDataUrl = await QRCode.toDataURL(scanUrl, {
      width: 360,
      margin: 2,
      color: { dark: "#3E241B", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    });

    return NextResponse.json(
      {
        ok: true,
        table: {
          id: created.id,
          label: created.label,
          section: created.section,
          isActive: created.isActive,
          createdAt: created.createdAt,
          rotatedAt: created.rotatedAt,
          feedbackCount: 0,
          unresolvedAlertCount: 0,
          tokenPreview: `${created.token.slice(0, 6)}…${created.token.slice(-4)}`,
          scanUrl,
          qrDataUrl,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "A table with that label already exists." },
      { status: 409 },
    );
  }
}
