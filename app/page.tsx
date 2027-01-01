import { Suspense } from "react";
import { cookies } from "next/headers";
import { FeedbackExperience } from "@/components/FeedbackExperience";
import { getRestaurantSettings } from "@/lib/settings";
import {
  resolveVerifiedTableFromCookie,
  TABLE_SESSION_COOKIE_NAME,
} from "@/lib/table-session";

interface HomePageProps {
  searchParams: Promise<{ qr?: string | string[] }>;
}

async function FeedbackLoader({
  searchParams,
}: {
  searchParams: Promise<{ qr?: string | string[] }>;
}) {
  const cookieStore = await cookies();
  const params = await searchParams;

  // NEVER read ?table=... from the URL. Table identity comes strictly from the signed HttpOnly cookie.
  const verifiedTable = resolveVerifiedTableFromCookie(
    cookieStore.get(TABLE_SESSION_COOKIE_NAME)?.value,
  );
  const settings = getRestaurantSettings();
  const qrParam = Array.isArray(params.qr) ? params.qr[0] : params.qr;

  return (
    <FeedbackExperience
      restaurantName={settings.restaurantName}
      googleReviewUrl={settings.googleReviewUrl || null}
      table={
        verifiedTable
          ? {
              verified: true,
              label: verifiedTable.tableLabel,
              section: verifiedTable.section,
            }
          : {
              verified: false,
              label: null,
              section: null,
            }
      }
      invalidQrNotice={qrParam === "invalid"}
    />
  );
}

function WarmLoadingShell() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center pz-warm-canvas px-4">
      <div className="flex flex-col items-center gap-3 rounded-[2rem] border-2 border-pz-dough bg-pz-card px-8 py-10 pz-shadow-card">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-pz-tomato font-display text-base font-bold tracking-wider text-white shadow-sm animate-pulse">
          PZ
        </span>
        <p className="font-display text-lg font-semibold text-pz-ink">
          Warming up the oven...
        </p>
      </div>
    </div>
  );
}

export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <Suspense fallback={<WarmLoadingShell />}>
      <FeedbackLoader searchParams={searchParams} />
    </Suspense>
  );
}
