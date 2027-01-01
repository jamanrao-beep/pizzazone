import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StaffLoginClient } from "@/components/staff/StaffLoginClient";
import {
  getCurrentStaff,
  getStaffUserCount,
  isSetupTokenRequired,
} from "@/lib/staff-auth";

async function StaffLoginGate() {
  const staff = await getCurrentStaff();
  if (staff) {
    redirect("/staff");
  }

  const needsSetup = getStaffUserCount() === 0;
  const setupTokenRequired = needsSetup ? isSetupTokenRequired() : false;

  return (
    <StaffLoginClient
      needsSetup={needsSetup}
      setupTokenRequired={setupTokenRequired}
    />
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center pz-warm-canvas text-sm font-bold text-pz-muted">
          Loading sign in...
        </div>
      }
    >
      <StaffLoginGate />
    </Suspense>
  );
}
