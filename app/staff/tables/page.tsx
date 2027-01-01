import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StaffTablesClient } from "@/components/staff/StaffTablesClient";
import { getCurrentStaff } from "@/lib/staff-auth";

async function StaffTablesGate() {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/staff/login");
  }
  return <StaffTablesClient userName={staff.displayName} userRole={staff.role} />;
}

export default function StaffTablesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center pz-warm-canvas text-sm font-bold text-pz-muted">
          Loading table QR codes...
        </div>
      }
    >
      <StaffTablesGate />
    </Suspense>
  );
}
