"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { ChefMascot } from "@/components/ChefMascot";

interface StaffLoginClientProps {
  needsSetup: boolean;
  setupTokenRequired: boolean;
}

export function StaffLoginClient({
  needsSetup,
  setupTokenRequired,
}: StaffLoginClientProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("Restaurant Manager");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? "/api/staff/setup" : "/api/staff/login";
      const payload = needsSetup
        ? {
            username,
            displayName,
            password,
            ...(setupToken.trim() ? { setupToken: setupToken.trim() } : {}),
          }
        : { username, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Authentication failed. Please check your details.");
        return;
      }

      router.push("/staff");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center pz-warm-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-[2rem] border-2 border-pz-dough bg-pz-card p-6 sm:p-8 pz-shadow-card">
        <div className="flex flex-col items-center text-center">
          <ChefMascot mood={needsSetup ? "welcome" : "asking"} size="sm" />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-pz-cheese-light/55 px-3 py-1 text-xs font-extrabold text-pz-ink">
            <ShieldCheck className="h-3.5 w-3.5 text-pz-basil" />
            Staff Only • Private Feedback
          </span>
          <h1 className="mt-2 font-display text-2xl font-bold text-pz-ink">
            {needsSetup ? "Create First Staff Admin" : "Pizza Zone Staff Sign In"}
          </h1>
          <p className="mt-1 text-sm text-pz-muted">
            {needsSetup
              ? "Set up your manager login to view customer feedback, table alerts, and QR codes."
              : "Sign in to check table alerts, review feedback, and manage QR codes."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="staff-username" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              Username
            </label>
            <input
              id="staff-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="manager"
              className="w-full rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
            />
          </div>

          {needsSetup && (
            <div>
              <label htmlFor="staff-display" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
                Display Name
              </label>
              <input
                id="staff-display"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Floor Manager"
                className="w-full rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="staff-password" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              Password
            </label>
            <input
              id="staff-password"
              type="password"
              autoComplete={needsSetup ? "new-password" : "current-password"}
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? "At least 8 characters" : "Enter password"}
              className="w-full rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
            />
          </div>

          {needsSetup && setupTokenRequired && (
            <div>
              <label htmlFor="staff-setup-token" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
                Setup Token (from STAFF_SETUP_TOKEN)
              </label>
              <input
                id="staff-setup-token"
                type="password"
                required
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                placeholder="Paste server setup token"
                className="w-full rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#E5B0A6] bg-[#FFF0EC] p-3 text-xs font-bold text-pz-sauce">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-pz-tomato px-5 py-3 font-display text-lg font-bold text-white pz-shadow-btn transition hover:bg-pz-sauce disabled:opacity-70"
          >
            <KeyRound className="h-4 w-4" />
            {submitting
              ? "Please wait..."
              : needsSetup
                ? "Create Admin Account"
                : "Sign In"}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold text-pz-muted hover:text-pz-ink-soft"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to guest feedback screen
          </Link>
        </div>
      </div>
    </div>
  );
}
