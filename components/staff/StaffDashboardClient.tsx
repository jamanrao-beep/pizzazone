"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatRelativeMinutes, formatRestaurantDateTime } from "@/lib/format";
import { StaffShell } from "./StaffShell";

interface AnswerPair {
  value: string;
  label: string;
}

interface FeedbackItem {
  id: string;
  tableLabel: string;
  tableVerified: boolean;
  classification: "positive" | "average" | "negative";
  averageScore: number;
  negativeCount: number;
  negativeAreas: string[];
  answers: {
    foodExperience: AnswerPair;
    foodQuality: AnswerPair;
    serviceExperience: AnswerPair;
    staffBehaviour: AnswerPair;
    waitingTime: AnswerPair;
    ambience: AnswerPair;
    valueForMoney: AnswerPair;
  };
  suggestions: string[];
  comments: string;
  staffStatus: "new" | "acknowledged" | "resolved";
  staffNote: string;
  notificationStatus: string;
  notificationDetails: Array<{ channel: string; status: string; detail: string }>;
  createdAt: string;
  updatedAt: string;
}

interface DashboardStats {
  totalCount: number;
  positiveCount: number;
  averageCount: number;
  negativeCount: number;
  activeAlerts: number;
  avgScore: number;
  positiveRate: number;
}

interface StaffDashboardClientProps {
  userName: string;
  userRole: string;
}

function playGentleAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // audio may be blocked until user interaction
  }
}

export function StaffDashboardClient({ userName, userRole }: StaffDashboardClientProps) {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalCount: 0,
    positiveCount: 0,
    averageCount: 0,
    negativeCount: 0,
    activeAlerts: 0,
    avgScore: 0,
    positiveRate: 0,
  });
  const [tableOptions, setTableOptions] = useState<string[]>([]);
  const [filterClass, setFilterClass] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterTable, setFilterTable] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [newAlertBanner, setNewAlertBanner] = useState<number>(0);

  const prevAlertsRef = useRef<number | null>(null);

  const fetchFeedbackData = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterClass !== "all") params.set("classification", filterClass);
    if (filterStatus !== "all") params.set("status", filterStatus);
    if (filterTable !== "all") params.set("table", filterTable);

    const res = await fetch(`/api/staff/feedback?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error("Could not load feedback feed.");
    }
    return (await res.json()) as {
      items: FeedbackItem[];
      stats: DashboardStats;
      tableOptions: string[];
    };
  }, [filterClass, filterStatus, filterTable]);

  const applyFeedbackData = useCallback(
    (data: {
      items: FeedbackItem[];
      stats: DashboardStats;
      tableOptions: string[];
    }) => {
      if (
        prevAlertsRef.current !== null &&
        data.stats.activeAlerts > prevAlertsRef.current
      ) {
        setNewAlertBanner(data.stats.activeAlerts - prevAlertsRef.current);
        if (soundEnabled) {
          playGentleAlertChime();
        }
      }
      prevAlertsRef.current = data.stats.activeAlerts;

      setItems(data.items);
      setStats(data.stats);
      setTableOptions(data.tableOptions);
    },
    [soundEnabled],
  );

  const loadFeedback = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const data = await fetchFeedbackData();
        applyFeedbackData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load feedback.");
      } finally {
        setLoading(false);
      }
    },
    [applyFeedbackData, fetchFeedbackData],
  );

  useEffect(() => {
    let active = true;
    fetchFeedbackData()
      .then((data) => {
        if (!active) return;
        applyFeedbackData(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load feedback.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyFeedbackData, fetchFeedbackData]);

  // Live poll every 10 seconds for instant table alerts
  useEffect(() => {
    const id = window.setInterval(() => {
      fetchFeedbackData()
        .then((data) => applyFeedbackData(data))
        .catch(() => {
          // ignore transient polling errors
        });
    }, 10_000);
    return () => window.clearInterval(id);
  }, [applyFeedbackData, fetchFeedbackData]);

  async function updateItem(
    id: string,
    payload: { status?: "new" | "acknowledged" | "resolved"; staffNote?: string },
  ) {
    setSavingId(id);
    try {
      const res = await fetch(`/api/staff/feedback/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setNewAlertBanner(0);
        await loadFeedback(true);
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <StaffShell userName={userName} userRole={userRole} activeAlerts={stats.activeAlerts}>
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-pz-ink sm:text-3xl">
              Incoming Guest Feedback
            </h1>
            <p className="mt-1 text-sm font-semibold text-pz-muted">
              Auto-refreshes every 10 seconds. Unresolved table alerts stay pinned at the top.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSoundEnabled((prev) => {
                  const next = !prev;
                  if (next) playGentleAlertChime();
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition ${
                soundEnabled
                  ? "border-pz-basil bg-pz-basil-soft text-pz-basil"
                  : "border-pz-dough bg-white text-pz-ink-soft hover:bg-pz-butter"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? "Chime On" : "Chime Off"}
            </button>

            <button
              type="button"
              onClick={() => void loadFeedback(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-pz-dough bg-white px-3.5 py-2 text-xs font-extrabold text-pz-ink transition hover:bg-pz-butter"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* New Alert Toast */}
        {newAlertBanner > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-pz-tomato bg-pz-tomato-soft px-4 py-3 text-sm font-bold text-pz-sauce">
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4 animate-bounce" />
              {newAlertBanner} new table alert{newAlertBanner > 1 ? "s" : ""} arrived!
            </span>
            <button
              type="button"
              onClick={() => setNewAlertBanner(0)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-4 pz-shadow-option">
            <p className="text-xs font-extrabold uppercase tracking-wide text-pz-muted">
              Active Table Alerts
            </p>
            <p
              className={`mt-1 font-display text-3xl font-bold ${
                stats.activeAlerts > 0 ? "text-pz-tomato" : "text-pz-basil"
              }`}
            >
              {stats.activeAlerts}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-pz-muted">
              {stats.activeAlerts > 0 ? "Needs attention now" : "All caught up!"}
            </p>
          </div>

          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-4 pz-shadow-option">
            <p className="text-xs font-extrabold uppercase tracking-wide text-pz-muted">
              Total Feedback
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-pz-ink">
              {stats.totalCount}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-pz-muted">
              {stats.negativeCount} flagged • {stats.averageCount} average
            </p>
          </div>

          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-4 pz-shadow-option">
            <p className="text-xs font-extrabold uppercase tracking-wide text-pz-muted">
              Average Score
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-pz-ink">
              {stats.totalCount > 0 ? `${stats.avgScore.toFixed(1)}` : "—"}
              <span className="text-base font-semibold text-pz-muted"> / 5</span>
            </p>
            <p className="mt-0.5 text-xs font-semibold text-pz-muted">
              Across all 7 ratings
            </p>
          </div>

          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-4 pz-shadow-option">
            <p className="text-xs font-extrabold uppercase tracking-wide text-pz-muted">
              Happy Guests
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-pz-basil">
              {stats.totalCount > 0 ? `${stats.positiveRate}%` : "—"}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-pz-muted">
              {stats.positiveCount} positive responses
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-pz-dough bg-white/85 p-3">
          <select
            aria-label="Filter by sentiment"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="rounded-xl border border-pz-crust bg-pz-cream px-3 py-2 text-xs font-extrabold text-pz-ink"
          >
            <option value="all">All Moods</option>
            <option value="negative">Needs Attention</option>
            <option value="average">Average</option>
            <option value="positive">Positive</option>
          </select>

          <select
            aria-label="Filter by staff status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-pz-crust bg-pz-cream px-3 py-2 text-xs font-extrabold text-pz-ink"
          >
            <option value="all">All Statuses</option>
            <option value="unresolved">Unresolved Only</option>
            <option value="new">New</option>
            <option value="acknowledged">Attending</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            aria-label="Filter by table"
            value={filterTable}
            onChange={(e) => setFilterTable(e.target.value)}
            className="rounded-xl border border-pz-crust bg-pz-cream px-3 py-2 text-xs font-extrabold text-pz-ink"
          >
            <option value="all">All Tables</option>
            <option value="walk_in">Walk-in (No QR)</option>
            {tableOptions.map((tbl) => (
              <option key={tbl} value={tbl}>
                {tbl}
              </option>
            ))}
          </select>

          <span className="ml-auto text-xs font-bold text-pz-muted">
            Showing {items.length} entr{items.length === 1 ? "y" : "ies"}
          </span>
        </div>

        {error && (
          <div className="rounded-2xl border border-pz-tomato/40 bg-pz-tomato-soft p-4 text-sm font-bold text-pz-sauce">
            {error}
          </div>
        )}

        {/* Feedback Cards */}
        {loading && items.length === 0 ? (
          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-10 text-center text-sm font-bold text-pz-muted">
            Loading guest feedback...
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-pz-crust bg-pz-card p-12 text-center">
            <BellOff className="h-9 w-9 text-pz-muted" />
            <h2 className="font-display text-xl font-bold text-pz-ink">
              No feedback matches this view yet
            </h2>
            <p className="max-w-sm text-sm text-pz-muted">
              Scan a table QR code from the Table QR Codes tab and submit a test response to
              watch it pop in here live!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const isAlert = item.classification === "negative";
              const isUnresolved = item.staffStatus !== "resolved";
              const borderClass =
                isAlert && isUnresolved
                  ? "border-pz-tomato/70 bg-[#FFF7F4]"
                  : item.classification === "positive"
                    ? "border-pz-basil/30 bg-pz-card"
                    : "border-pz-dough bg-pz-card";

              return (
                <article
                  key={item.id}
                  className={`rounded-3xl border-2 p-5 pz-shadow-option ${borderClass}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Table Badge */}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                          item.tableVerified
                            ? "bg-pz-basil-soft text-pz-basil"
                            : "bg-pz-dough text-pz-ink-soft"
                        }`}
                      >
                        {item.tableVerified && <ShieldCheck className="h-3.5 w-3.5" />}
                        {item.tableLabel}
                        {item.tableVerified ? " • Verified QR" : " • Walk-in"}
                      </span>

                      {/* Classification Badge */}
                      {item.classification === "negative" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-pz-tomato px-3 py-1 text-xs font-extrabold text-white">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Needs Attention ({item.averageScore.toFixed(1)}/5)
                        </span>
                      )}
                      {item.classification === "positive" && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-pz-cheese-light/70 px-3 py-1 text-xs font-extrabold text-pz-ink">
                          <span className="h-2 w-2 rounded-full bg-pz-basil" />
                          Positive ({item.averageScore.toFixed(1)}/5)
                        </span>
                      )}
                      {item.classification === "average" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-pz-butter px-3 py-1 text-xs font-extrabold text-pz-ink-soft">
                          Average ({item.averageScore.toFixed(1)}/5)
                        </span>
                      )}

                      {/* Status Badge */}
                      <span className="rounded-full border border-pz-crust bg-white px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-pz-ink-soft">
                        {item.staffStatus === "acknowledged" ? "Attending" : item.staffStatus}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold text-pz-muted">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatRestaurantDateTime(item.createdAt)}</span>
                      <span>({formatRelativeMinutes(item.createdAt)})</span>
                    </div>
                  </div>

                  {/* Ratings Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {[
                      ["Food", item.answers.foodExperience.label],
                      ["Quality", item.answers.foodQuality.label],
                      ["Service", item.answers.serviceExperience.label],
                      ["Staff", item.answers.staffBehaviour.label],
                      ["Wait Time", item.answers.waitingTime.label],
                      ["Ambience", item.answers.ambience.label],
                      ["Value", item.answers.valueForMoney.label],
                    ].map(([label, val]) => {
                      const flagged = item.negativeAreas.includes(label);
                      return (
                        <div
                          key={label}
                          className={`rounded-2xl border p-2.5 text-xs ${
                            flagged
                              ? "border-pz-tomato/40 bg-pz-tomato-soft/70"
                              : "border-pz-dough bg-white/90"
                          }`}
                        >
                          <p className="font-extrabold uppercase tracking-wide text-pz-muted text-[10px]">
                            {label}
                          </p>
                          <p className="mt-0.5 font-bold leading-snug text-pz-ink">{val}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tags & Comments */}
                  {(item.suggestions.length > 0 || item.comments) && (
                    <div className="mt-3.5 rounded-2xl border border-pz-dough bg-white/90 p-3.5">
                      {item.suggestions.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {item.suggestions.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-pz-butter px-2.5 py-0.5 text-[11px] font-bold text-pz-ink"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.comments && (
                        <p className="flex items-start gap-2 text-sm font-semibold leading-relaxed text-pz-ink">
                          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-pz-muted" />
                          <span>{item.comments}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Notification delivery badges for alerts */}
                  {isAlert && item.notificationDetails.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="text-pz-muted">Alert dispatch:</span>
                      {item.notificationDetails.map((d) => (
                        <span
                          key={d.channel}
                          title={d.detail}
                          className={`rounded-full px-2 py-0.5 capitalize ${
                            d.status === "sent"
                              ? "bg-pz-basil-soft text-pz-basil"
                              : d.status === "failed"
                                ? "bg-pz-tomato-soft text-pz-sauce"
                                : "bg-pz-dough/70 text-pz-muted"
                          }`}
                        >
                          {d.channel}: {d.status.replace("_", " ")}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Staff Follow-up Actions */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-pz-dough pt-3.5">
                    <input
                      type="text"
                      placeholder="Add internal staff note (e.g. spoke with table, replaced order)..."
                      value={draftNotes[item.id] ?? item.staffNote}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="min-w-[200px] flex-1 rounded-xl border border-pz-crust bg-white px-3 py-2 text-xs font-semibold text-pz-ink placeholder:text-pz-muted focus:border-pz-cheese focus:outline-none"
                    />

                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() =>
                        void updateItem(item.id, {
                          staffNote: draftNotes[item.id] ?? item.staffNote,
                        })
                      }
                      className="rounded-xl border border-pz-crust bg-white px-3 py-2 text-xs font-extrabold text-pz-ink hover:bg-pz-butter disabled:opacity-50"
                    >
                      Save Note
                    </button>

                    {item.staffStatus !== "acknowledged" && item.staffStatus !== "resolved" && (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() =>
                          void updateItem(item.id, {
                            status: "acknowledged",
                            staffNote: draftNotes[item.id] ?? item.staffNote,
                          })
                        }
                        className="rounded-xl bg-pz-cheese px-3.5 py-2 text-xs font-extrabold text-pz-ink hover:bg-pz-cheese-light disabled:opacity-50"
                      >
                        Mark Attending
                      </button>
                    )}

                    {item.staffStatus !== "resolved" ? (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() =>
                          void updateItem(item.id, {
                            status: "resolved",
                            staffNote: draftNotes[item.id] ?? item.staffNote,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-pz-basil px-3.5 py-2 text-xs font-extrabold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void updateItem(item.id, { status: "new" })}
                        className="rounded-xl border border-pz-dough bg-pz-cream px-3 py-2 text-xs font-bold text-pz-muted hover:bg-white disabled:opacity-50"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </StaffShell>
  );
}
