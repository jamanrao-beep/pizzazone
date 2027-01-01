"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { StaffShell } from "./StaffShell";

interface StaffTableItem {
  id: string;
  label: string;
  section: string;
  isActive: boolean;
  createdAt: string;
  rotatedAt: string;
  feedbackCount: number;
  unresolvedAlertCount: number;
  tokenPreview: string;
  scanUrl: string;
  qrDataUrl: string;
}

interface StaffTablesClientProps {
  userName: string;
  userRole: string;
}

export function StaffTablesClient({ userName, userRole }: StaffTablesClientProps) {
  const [tables, setTables] = useState<StaffTableItem[]>([]);
  const [baseUrl, setBaseUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newSection, setNewSection] = useState("Main Dining");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/tables", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load tables.");
      const data = (await res.json()) as { baseUrl: string; tables: StaffTableItem[] };
      setTables(data.tables);
      setBaseUrl(data.baseUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tables.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/staff/tables", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not load tables.");
        return (await res.json()) as { baseUrl: string; tables: StaffTableItem[] };
      })
      .then((data) => {
        if (!active) return;
        setTables(data.tables);
        setBaseUrl(data.baseUrl);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load tables.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newLabel.trim(), section: newSection.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not add table.");
        return;
      }
      setNewLabel("");
      await loadTables();
    } finally {
      setCreating(false);
    }
  }

  async function handleRotate(table: StaffTableItem) {
    const confirmed = window.confirm(
      `Rotate the secret QR token for ${table.label}? Any previously printed QR code for ${table.label} will immediately stop working.`,
    );
    if (!confirmed) return;
    setBusyId(table.id);
    try {
      const res = await fetch(`/api/staff/tables/${encodeURIComponent(table.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rotateToken: true }),
      });
      if (res.ok) await loadTables();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(table: StaffTableItem) {
    setBusyId(table.id);
    try {
      const res = await fetch(`/api/staff/tables/${encodeURIComponent(table.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !table.isActive }),
      });
      if (res.ok) await loadTables();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <StaffShell userName={userName} userRole={userRole}>
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-pz-ink sm:text-3xl">
              Secure Table QR Codes
            </h1>
            <p className="mt-1 max-w-2xl text-sm font-semibold text-pz-muted">
              Every QR uses an opaque, unguessable token verified on the server (no{" "}
              <code className="rounded bg-pz-dough px-1">?table=01</code> tampering). Tokens are
              hashed in SQLite and encrypted at rest for printing.
            </p>
            {baseUrl && (
              <p className="mt-1 text-xs font-bold text-pz-ink-soft">
                QR Base URL: <span className="font-mono">{baseUrl}</span> (set{" "}
                <code className="rounded bg-pz-dough px-1">APP_PUBLIC_URL</code> in production)
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl bg-pz-tomato px-4 py-2.5 font-display text-sm font-bold text-white pz-shadow-btn hover:bg-pz-sauce"
          >
            <Printer className="h-4 w-4" />
            Print Table Tents
          </button>
        </div>

        {/* Add Table Form */}
        <form
          onSubmit={handleCreateTable}
          className="no-print flex flex-wrap items-end gap-3 rounded-3xl border-2 border-pz-dough bg-pz-card p-4"
        >
          <div className="flex-1 min-w-[160px]">
            <label htmlFor="new-table-label" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              New Table Label
            </label>
            <input
              id="new-table-label"
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Table 13"
              className="w-full rounded-xl border-2 border-pz-dough bg-white px-3 py-2 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label htmlFor="new-table-section" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
              Section
            </label>
            <input
              id="new-table-section"
              type="text"
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              placeholder="e.g. Patio"
              className="w-full rounded-xl border-2 border-pz-dough bg-white px-3 py-2 text-sm font-semibold text-pz-ink focus:border-pz-cheese focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-pz-basil px-4 py-2 text-sm font-extrabold text-white hover:opacity-90 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {creating ? "Adding..." : "Add Table"}
          </button>
        </form>

        {error && (
          <div className="no-print rounded-2xl border border-pz-tomato/40 bg-pz-tomato-soft p-3 text-sm font-bold text-pz-sauce">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border-2 border-pz-dough bg-pz-card p-10 text-center text-sm font-bold text-pz-muted">
            Generating secure QR codes...
          </div>
        ) : (
          <div className="print-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => (
              <div
                key={table.id}
                className={`print-card flex flex-col items-center rounded-3xl border-2 p-5 text-center pz-shadow-option ${
                  table.isActive
                    ? "border-pz-dough bg-pz-card"
                    : "border-pz-crust/60 bg-pz-dough/40 opacity-80"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-pz-tomato-soft px-2.5 py-0.5 text-[11px] font-extrabold text-pz-sauce">
                    Pizza Zone
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      table.isActive
                        ? "bg-pz-basil-soft text-pz-basil"
                        : "bg-white text-pz-muted"
                    }`}
                  >
                    {table.isActive ? "Active" : "Paused"}
                  </span>
                </div>

                <h2 className="mt-3 font-display text-2xl font-bold text-pz-ink">
                  {table.label}
                </h2>
                <p className="text-xs font-bold text-pz-muted">{table.section}</p>

                {table.qrDataUrl && (
                  <div className="mt-3 rounded-2xl border-2 border-pz-cheese/60 bg-white p-2.5 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={table.qrDataUrl}
                      alt={`QR code for ${table.label}`}
                      className="h-44 w-44"
                    />
                  </div>
                )}

                <p className="mt-2.5 font-display text-sm font-semibold text-pz-ink">
                  Scan to share your slice of feedback!
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-pz-muted">
                  <ShieldCheck className="h-3 w-3 text-pz-basil" />
                  Token: <span className="font-mono">{table.tokenPreview}</span>
                </p>

                <div className="no-print mt-3 flex items-center gap-3 text-[11px] font-bold text-pz-muted">
                  <span>{table.feedbackCount} responses</span>
                  {table.unresolvedAlertCount > 0 && (
                    <span className="text-pz-tomato">
                      • {table.unresolvedAlertCount} alert{table.unresolvedAlertCount > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                <div className="no-print mt-4 flex w-full flex-wrap gap-2">
                  <a
                    href={table.qrDataUrl}
                    download={`pizzazone-${table.label.toLowerCase().replace(/\s+/g, "-")}-qr.png`}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-pz-crust bg-white px-2.5 py-2 text-xs font-extrabold text-pz-ink hover:bg-pz-butter"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG
                  </a>

                  <a
                    href={table.scanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-pz-crust bg-white px-2.5 py-2 text-xs font-extrabold text-pz-ink hover:bg-pz-butter"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Test Scan
                  </a>

                  <button
                    type="button"
                    disabled={busyId === table.id}
                    onClick={() => void handleRotate(table)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-pz-dough bg-pz-cream px-2.5 py-2 text-xs font-bold text-pz-ink-soft hover:bg-pz-butter disabled:opacity-50"
                    title="Invalidate old QR and generate a new token"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Rotate
                  </button>

                  <button
                    type="button"
                    disabled={busyId === table.id}
                    onClick={() => void handleToggleActive(table)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-pz-dough bg-pz-cream px-2.5 py-2 text-xs font-bold text-pz-ink-soft hover:bg-pz-butter disabled:opacity-50"
                    title={table.isActive ? "Pause QR code" : "Activate QR code"}
                  >
                    {table.isActive ? (
                      <ToggleRight className="h-4 w-4 text-pz-basil" />
                    ) : (
                      <ToggleLeft className="h-4 w-4 text-pz-muted" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </StaffShell>
  );
}
