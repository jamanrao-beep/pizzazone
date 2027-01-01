import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StaffDashboardClient } from "@/components/staff/StaffDashboardClient";
import { getCurrentStaff } from "@/lib/staff-auth";

async function StaffDashboardGate() {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/staff/login");
  }
  return <StaffDashboardClient userName={staff.displayName} userRole={staff.role} />;
}

export default function StaffDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center pz-warm-canvas text-sm font-bold text-pz-muted">
          Checking staff session...
        </div>
      }
    >
      <StaffDashboardGate />
    </Suspense>
  );
}
