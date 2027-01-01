"use client";

import { useState } from "react";
import { Check, ClipboardCopy, ExternalLink, Info } from "lucide-react";
import { ChefMascot } from "./ChefMascot";

interface GoogleReviewCardProps {
  googleReviewUrl: string | null;
  initialDraft: string;
  onMaybeLater: () => void;
  onOpenedReview: () => void;
}

export function GoogleReviewCard({
  googleReviewUrl,
  initialDraft,
  onMaybeLater,
  onOpenedReview,
}: GoogleReviewCardProps) {
  const [draft, setDraft] = useState(initialDraft);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [showDraftEditor, setShowDraftEditor] = useState(true);
  const [includeDraftPermission, setIncludeDraftPermission] = useState(false);

  async function handleCopyDraft() {
    try {
      await navigator.clipboard.writeText(draft.trim());
      setCopyState("copied");
      setIncludeDraftPermission(true);
      window.setTimeout(() => setCopyState("idle"), 3000);
    } catch {
      setCopyState("error");
    }
  }

  async function handleOpenGoogleReview() {
    if (!googleReviewUrl) return;
    if (includeDraftPermission && draft.trim()) {
      try {
        await navigator.clipboard.writeText(draft.trim());
        setCopyState("copied");
      } catch {
        // Opening Google review must still work even if clipboard is denied
      }
    }
    window.open(googleReviewUrl, "_blank", "noopener,noreferrer");
    onOpenedReview();
  }

  return (
    <div className="flex flex-col items-center text-center">
      <ChefMascot
        mood="thankyou"
        size="md"
        speechText="Thanks for spending time with us!"
        tone="positive"
      />

      <h2 className="mt-4 font-display text-2xl font-bold leading-tight text-pz-ink sm:text-[28px]">
        Would you also like to share your experience on Google?
      </h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-pz-ink-soft sm:text-[15px]">
        We read every review and are constantly working to fix issues and improve Pizza
        Zone every day. You&apos;re welcome to share an honest review in your own words.
      </p>

      {/* Optional consent-based feedback draft helper */}
      <div className="mt-5 w-full rounded-2xl border-2 border-pz-dough bg-pz-cream/90 p-3.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-pz-ink-soft">
            Editable review draft (optional)
          </span>
          <button
            type="button"
            onClick={() => setShowDraftEditor((prev) => !prev)}
            className="text-xs font-bold text-pz-sauce hover:underline"
          >
            {showDraftEditor ? "Hide draft" : "Show draft"}
          </button>
        </div>

        {showDraftEditor && (
          <div className="mt-2.5 space-y-2.5">
            <label htmlFor="pz-review-draft" className="sr-only">
              Editable Google review draft
            </label>
            <textarea
              id="pz-review-draft"
              rows={4}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full resize-none rounded-xl border-2 border-pz-crust/70 bg-white px-3 py-2.5 text-sm leading-relaxed text-pz-ink placeholder:text-pz-muted focus:border-pz-cheese focus:outline-none"
            />

            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-snug text-pz-ink-soft">
              <input
                type="checkbox"
                checked={includeDraftPermission}
                onChange={(e) => setIncludeDraftPermission(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-pz-crust accent-pz-tomato"
              />
              <span>
                Allow copying this draft to my clipboard when I tap Write a Google Review
                (I can edit everything before posting on Google).
              </span>
            </label>

            <button
              type="button"
              onClick={handleCopyDraft}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border-2 border-pz-crust bg-white px-3.5 py-2 text-xs font-bold text-pz-ink transition hover:bg-pz-butter"
            >
              {copyState === "copied" ? (
                <>
                  <Check className="h-4 w-4 text-pz-basil" />
                  Copied! You can paste and edit it on Google.
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-4 w-4 text-pz-ink-soft" />
                  Copy my feedback draft to clipboard
                </>
              )}
            </button>
            {copyState === "error" && (
              <p className="text-xs font-semibold text-pz-sauce">
                Clipboard access was blocked — you can select and copy the text above directly.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Notice if restaurant hasn't configured its real Google review URL yet */}
      {!googleReviewUrl && (
        <div className="mt-4 flex w-full items-start gap-2.5 rounded-2xl border border-pz-crust bg-pz-butter/70 p-3 text-left text-xs leading-relaxed text-pz-ink-soft">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-pz-cheese-deep" />
          <span>
            Pizza Zone&apos;s official Google Review link hasn&apos;t been added yet by the
            restaurant team. You can still copy your draft above or finish below.
          </span>
        </div>
      )}

      <div className="mt-5 flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={handleOpenGoogleReview}
          disabled={!googleReviewUrl}
          className={`inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 font-display text-lg font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pz-tomato ${
            googleReviewUrl
              ? "bg-pz-tomato text-white pz-shadow-btn hover:bg-pz-sauce"
              : "cursor-not-allowed bg-pz-dough text-pz-muted"
          }`}
        >
          Write a Google Review
          <ExternalLink className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onMaybeLater}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-pz-dough bg-white px-5 py-3 text-sm font-extrabold text-pz-ink-soft transition hover:border-pz-crust hover:bg-pz-butter/50 hover:text-pz-ink"
        >
          Maybe Later
        </button>
      </div>
    </div>
  );
}
