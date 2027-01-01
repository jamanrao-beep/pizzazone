import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StaffSettingsClient } from "@/components/staff/StaffSettingsClient";
import { getCurrentStaff } from "@/lib/staff-auth";

async function StaffSettingsGate() {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/staff/login");
  }
  return <StaffSettingsClient userName={staff.displayName} userRole={staff.role} />;
}

export default function StaffSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center pz-warm-canvas text-sm font-bold text-pz-muted">
          Loading settings...
        </div>
      }
    >
      <StaffSettingsGate />
    </Suspense>
  );
}
