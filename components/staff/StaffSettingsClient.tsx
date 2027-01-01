"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Save,
  Send,
} from "lucide-react";
import { StaffShell } from "./StaffShell";

interface ChannelStatus {
  id: string;
  name: string;
  description: string;
  status: "active" | "configured" | "not_configured";
  missingEnvVars: string[];
}

interface SettingsPayload {
  settings: {
    restaurantName: string;
    googleReviewUrl: string;
    googleReviewUrlSource: "database" | "env" | "unconfigured";
  };
  channels: ChannelStatus[];
}

interface StaffSettingsClientProps {
  userName: string;
  userRole: string;
}

export function StaffSettingsClient({ userName, userRole }: StaffSettingsClientProps) {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [restaurantName, setRestaurantName] = useState("Pizza Zone, Begumpet");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<
    Array<{ channel: string; status: string; detail: string }> | null
  >(null);

  useEffect(() => {
    let active = true;
    fetch("/api/staff/settings", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load settings.");
        return (await res.json()) as SettingsPayload;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setRestaurantName(json.settings.restaurantName);
        setGoogleReviewUrl(json.settings.googleReviewUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load settings.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/staff/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: restaurantName.trim(),
          googleReviewUrl: googleReviewUrl.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as SettingsPayload & {
        error?: string;
        ok?: boolean;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not save settings.");
        return;
      }
      setData({ settings: json.settings, channels: json.channels });
      setSaveMessage("Settings saved successfully!");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTestAlert() {
    setTesting(true);
    setTestResults(null);
    try {
      const res = await fetch("/api/staff/settings", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as {
        results?: Array<{ channel: string; status: string; detail: string }>;
      };
      if (json.results) {
        setTestResults(json.results);
      }
    } finally {
      setTesting(false);
    }
  }

  return (
    <StaffShell userName={userName} userRole={userRole}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-pz-ink sm:text-3xl">
            Settings & External Integrations
          </h1>
          <p className="mt-1 text-sm font-semibold text-pz-muted">
            Configure Pizza Zone&apos;s verified Google Review URL and inspect real-time
            notification channel credentials. Missing keys are clearly listed — never mocked.
          </p>
        </div>

        {/* Google Review URL Configuration */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl border-2 border-pz-dough bg-pz-card p-6 pz-shadow-option space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-pz-ink">
              Official Google Review Link
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                data?.settings.googleReviewUrl
                  ? "bg-pz-basil-soft text-pz-basil"
                  : "bg-pz-butter text-pz-ink-soft"
              }`}
            >
              {data?.settings.googleReviewUrl
                ? `Configured (${data.settings.googleReviewUrlSource})`
                : "Not Configured Yet"}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-pz-muted">
            Every guest (positive, average, and negative) is invited equally to review on
            Google using this link. Copy the exact &ldquo;Ask for reviews&rdquo; URL from
            your Google Business Profile (must start with <code>https://</code>).
          </p>

          <div>
            <label htmlFor="pz-restaurant-name" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              Restaurant Display Name
            </label>
            <input
              id="pz-restaurant-name"
              type="text"
              required
              value={restaurantName}
              onChange={(e) => setRestaurantName(e.target.value)}
              className="w-full rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pz-google-url" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              Google Review URL
            </label>
            <div className="flex gap-2">
              <input
                id="pz-google-url"
                type="url"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/YOUR_PLACE_CODE/review"
                className="flex-1 rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2.5 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
              />
              {googleReviewUrl && (
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-pz-dough bg-white px-3 py-2 text-xs font-extrabold text-pz-ink-soft hover:bg-pz-butter"
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#E5B0A6] bg-[#FFF0EC] p-3 text-xs font-bold text-pz-sauce">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {saveMessage && (
            <div className="flex items-center gap-2 rounded-xl bg-pz-basil-soft p-3 text-xs font-extrabold text-pz-basil">
              <CheckCircle2 className="h-4 w-4" />
              <span>{saveMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl bg-pz-tomato px-5 py-2.5 font-display text-sm font-bold text-white pz-shadow-btn hover:bg-pz-sauce disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </form>

        {/* Staff Alert Channels Status */}
        <section className="rounded-3xl border-2 border-pz-dough bg-pz-card p-6 pz-shadow-option space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-pz-tomato" />
              <h2 className="font-display text-xl font-bold text-pz-ink">
                Negative Feedback Alert Channels
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void handleSendTestAlert()}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-pz-crust bg-white px-4 py-2 text-xs font-extrabold text-pz-ink hover:bg-pz-butter disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {testing ? "Testing channels..." : "Send Test Alert"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(data?.channels ?? []).map((channel) => (
              <div
                key={channel.id}
                className="rounded-2xl border-2 border-pz-dough bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-pz-ink">
                    {channel.name}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      channel.status === "active" || channel.status === "configured"
                        ? "bg-pz-basil-soft text-pz-basil"
                        : "bg-pz-butter text-pz-ink-soft"
                    }`}
                  >
                    {channel.status === "active"
                      ? "Active"
                      : channel.status === "configured"
                        ? "Configured"
                        : "Missing Keys"}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-pz-muted">
                  {channel.description}
                </p>
                {channel.missingEnvVars.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {channel.missingEnvVars.map((envVar) => (
                      <code
                        key={envVar}
                        className="rounded-lg bg-pz-dough/70 px-2 py-0.5 text-[11px] font-bold text-pz-ink-soft"
                      >
                        {envVar}
                      </code>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {testResults && (
            <div className="rounded-2xl border border-pz-crust bg-pz-cream p-4 space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
                Test Dispatch Results
              </p>
              {testResults.map((r) => (
                <div key={r.channel} className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-extrabold capitalize text-pz-ink">{r.channel}:</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      r.status === "sent"
                        ? "bg-pz-basil-soft text-pz-basil"
                        : r.status === "failed"
                          ? "bg-pz-tomato-soft text-pz-sauce"
                          : "bg-pz-dough text-pz-muted"
                    }`}
                  >
                    {r.status}
                  </span>
                  <span className="text-pz-muted">{r.detail}</span>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-pz-muted">
            Copy <code className="rounded bg-pz-dough px-1">.env.example</code> to{" "}
            <code className="rounded bg-pz-dough px-1">.env.local</code> and add credentials
            for Email (Resend), WhatsApp Business Cloud API, or a Slack/Teams/n8n webhook,
            then restart the server.
          </p>
        </section>
      </div>
    </StaffShell>
  );
}
