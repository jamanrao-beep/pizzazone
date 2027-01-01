"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ExternalLink,
  LogOut,
  QrCode,
  Settings,
} from "lucide-react";

interface StaffShellProps {
  userName: string;
  userRole: string;
  activeAlerts?: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/staff", label: "Live Feedback", icon: Bell },
  { href: "/staff/tables", label: "Table QR Codes", icon: QrCode },
  { href: "/staff/settings", label: "Integrations", icon: Settings },
];

export function StaffShell({
  userName,
  userRole,
  activeAlerts = 0,
  children,
}: StaffShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/staff/logout", { method: "POST" });
      router.push("/staff/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-dvh w-full pz-warm-canvas">
      <header className="no-print sticky top-0 z-30 border-b-2 border-pz-dough bg-pz-cream/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/staff" className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-pz-tomato font-display text-sm font-bold tracking-wider text-white shadow-sm">
                PZ
              </span>
              <div>
                <p className="font-display text-base font-bold leading-tight text-pz-ink">
                  Pizza Zone • Staff Console
                </p>
                <p className="text-[11px] font-bold text-pz-muted">
                  Begumpet • Signed in as {userName} ({userRole})
                </p>
              </div>
            </Link>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Staff navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/staff"
                  ? pathname === "/staff"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition sm:text-sm ${
                    isActive
                      ? "bg-pz-tomato text-white shadow-sm"
                      : "bg-white text-pz-ink-soft border border-pz-dough hover:bg-pz-butter"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.href === "/staff" && activeAlerts > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                        isActive
                          ? "bg-white text-pz-tomato"
                          : "bg-pz-tomato text-white"
                      }`}
                    >
                      {activeAlerts}
                    </span>
                  )}
                </Link>
              );
            })}

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-pz-dough bg-white px-3 py-2 text-xs font-bold text-pz-muted transition hover:bg-pz-butter hover:text-pz-ink"
            >
              Guest View
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pz-dough bg-white px-3 py-2 text-xs font-extrabold text-pz-sauce transition hover:bg-pz-tomato-soft disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? "..." : "Logout"}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
