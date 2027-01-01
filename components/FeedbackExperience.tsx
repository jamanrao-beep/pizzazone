"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  MapPin,
  Send,
  ShieldCheck,
  SkipForward,
} from "lucide-react";
import {
  ADDITIONAL_FEEDBACK_PLACEHOLDER,
  ADDITIONAL_FEEDBACK_PROMPT,
  classifyFeedback,
  moodFromSentiment,
  RATING_QUESTIONS,
  SUGGESTION_CHIPS,
  TOTAL_QUESTIONS,
  type ChefMood,
  type RatingAnswers,
} from "@/lib/feedback-config";
import { buildSuggestedReviewDraft } from "@/lib/format";
import { CelebrationOverlay } from "./CelebrationOverlay";
import { ChefMascot } from "./ChefMascot";
import { GoogleReviewCard } from "./GoogleReviewCard";
import { OpeningAnimation } from "./OpeningAnimation";
import { PizzaProgressBar } from "./PizzaProgressBar";

type FlowStage =
  | "intro"
  | "welcome"
  | "questions"
  | "apology"
  | "apologySent"
  | "googleReview"
  | "done";

export interface TableBadgeInfo {
  verified: boolean;
  label: string | null;
  section: string | null;
}

interface FeedbackExperienceProps {
  restaurantName: string;
  googleReviewUrl: string | null;
  table: TableBadgeInfo;
  invalidQrNotice: boolean;
  frontendOnly?: boolean;
}

function createSubmissionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000000".replace(/0/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

const DEFAULT_ASKING_MESSAGES = [
  "I'm all ears! Tell me honestly.",
  "Every honest note helps us improve.",
  "Take your time — tap what fits best.",
  "Our team loves hearing how we did.",
  "Fresh, fair, and quick!",
  "Cozy vibes matter just as much as crust.",
  "Last rating before optional notes!",
];

export function FeedbackExperience({
  restaurantName,
  googleReviewUrl,
  table,
  invalidQrNotice,
  frontendOnly = false,
}: FeedbackExperienceProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [stage, setStage] = useState<FlowStage>("intro");
  const [stepIndex, setStepIndex] = useState(0); // 0..7
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Partial<RatingAnswers>>({});
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [comments, setComments] = useState("");
  const submissionIdRef = useRef<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  const handleIntroComplete = useCallback(() => {
    setStage((curr) => (curr === "intro" ? "welcome" : curr));
  }, []);

  const isAllRatingsComplete = RATING_QUESTIONS.every((q) => Boolean(answers[q.id]));

  const currentClassification = useMemo(() => {
    if (!isAllRatingsComplete) return null;
    try {
      return classifyFeedback(answers as RatingAnswers);
    } catch {
      return null;
    }
  }, [answers, isAllRatingsComplete]);

  const currentRatingQuestion = stepIndex < RATING_QUESTIONS.length ? RATING_QUESTIONS[stepIndex] : null;
  const selectedCurrentOption = currentRatingQuestion
    ? currentRatingQuestion.options.find((opt) => opt.value === answers[currentRatingQuestion.id])
    : undefined;

  const currentMood: ChefMood = useMemo(() => {
    if (stage === "questions") {
      if (currentRatingQuestion && selectedCurrentOption) {
        return moodFromSentiment(selectedCurrentOption.sentiment);
      }
      if (!currentRatingQuestion) {
        if (suggestions.includes("Everything was great!") && suggestions.length === 1) {
          return "excited";
        }
        if (suggestions.length > 0 || comments.trim().length > 0) {
          return "thinking";
        }
        return "asking";
      }
      return "asking";
    }
    if (stage === "apology") return "apologetic";
    if (stage === "apologySent") return "concerned";
    if (stage === "googleReview" || stage === "done") return "thankyou";
    return "welcome";
  }, [comments, currentRatingQuestion, selectedCurrentOption, stage, suggestions]);

  const currentSpeechText = useMemo(() => {
    if (stage !== "questions") return null;
    if (currentRatingQuestion) {
      if (selectedCurrentOption) return selectedCurrentOption.reaction;
      return DEFAULT_ASKING_MESSAGES[stepIndex] ?? "Tell me what you thought!";
    }
    if (suggestions.includes("Everything was great!") && suggestions.length === 1) {
      return "Yay! That makes our whole kitchen smile.";
    }
    if (suggestions.length > 0) {
      return "Thank you for sharing that — we're listening closely!";
    }
    if (comments.trim().length > 0) {
      return "Every word helps us bake a better visit!";
    }
    return "Any little note you'd like to whisper to our team?";
  }, [comments, currentRatingQuestion, selectedCurrentOption, stage, stepIndex, suggestions]);

  const speechTone = useMemo(() => {
    if (currentRatingQuestion && selectedCurrentOption) {
      return selectedCurrentOption.sentiment === "negative"
        ? "concerned"
        : selectedCurrentOption.sentiment;
    }
    if (!currentRatingQuestion && suggestions.includes("Everything was great!") && suggestions.length === 1) {
      return "positive";
    }
    return "default";
  }, [currentRatingQuestion, selectedCurrentOption, suggestions]);

  const draftText = useMemo(
    () => buildSuggestedReviewDraft(answers, suggestions, comments),
    [answers, comments, suggestions],
  );

  function toggleSuggestion(chip: string) {
    setSuggestions((prev) => {
      if (prev.includes(chip)) {
        return prev.filter((item) => item !== chip);
      }
      if (chip === "Everything was great!") {
        return [chip];
      }
      return [...prev.filter((item) => item !== "Everything was great!"), chip];
    });
  }

  async function submitFeedbackToServer(): Promise<boolean> {
    if (!isAllRatingsComplete) {
      setSubmitError("Please answer all rating questions before sending.");
      return false;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    if (frontendOnly) {
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      setIsSubmitting(false);
      return true;
    }

    try {
      if (!submissionIdRef.current) {
        submissionIdRef.current = createSubmissionId();
      }
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submissionIdRef.current,
          answers: answers as RatingAnswers,
          suggestions,
          comments: comments.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setSubmitError(payload.error ?? "Could not send your feedback. Please try again.");
        return false;
      }
      return true;
    } catch {
      setSubmitError("Connection hiccup! Please tap again to send your feedback.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleBack() {
    setSubmitError(null);
    if (stage === "apology") {
      setDirection(-1);
      setStage("questions");
      setStepIndex(RATING_QUESTIONS.length);
      return;
    }
    if (stepIndex === 0) {
      setStage("welcome");
      return;
    }
    setDirection(-1);
    setStepIndex((prev) => prev - 1);
  }

  async function handleNextFromQuestion() {
    setSubmitError(null);
    if (currentRatingQuestion) {
      if (!selectedCurrentOption) return;
      setDirection(1);
      setStepIndex((prev) => prev + 1);
      return;
    }

    // Step 8 (Additional Feedback)
    if (currentClassification?.classification === "negative") {
      setDirection(1);
      setStage("apology");
      return;
    }

    const ok = await submitFeedbackToServer();
    if (ok) {
      setDirection(1);
      setStage("googleReview");
    }
  }

  async function handleSkipAdditional() {
    setComments("");
    setSuggestions([]);
    setSubmitError(null);

    if (currentClassification?.classification === "negative") {
      setDirection(1);
      setStage("apology");
      return;
    }

    const ok = await submitFeedbackToServer();
    if (ok) {
      setDirection(1);
      setStage("googleReview");
    }
  }

  async function handleSendApologyFeedback() {
    const ok = await submitFeedbackToServer();
    if (ok) {
      setDirection(1);
      setStage("apologySent");
    }
  }

  function goToDone() {
    setShowCelebration(true);
    setStage("done");
    window.setTimeout(() => setShowCelebration(false), 3600);
  }

  function resetExperience() {
    setAnswers({});
    setSuggestions([]);
    setComments("");
    setStepIndex(0);
    setSubmitError(null);
    setShowCelebration(false);
    submissionIdRef.current = "";
    setStage("welcome");
  }

  // Opening pizza-toss animation screen
  if (stage === "intro") {
    return (
      <AnimatePresence mode="wait">
        <OpeningAnimation onComplete={handleIntroComplete} />
      </AnimatePresence>
    );
  }

  const isApologyStage = stage === "apology" || stage === "apologySent";

  return (
    <div
      className={`relative flex min-h-dvh w-full flex-col items-center px-4 py-4 sm:py-8 transition-colors duration-500 ${
        isApologyStage ? "pz-apology-canvas" : "pz-warm-canvas"
      }`}
    >
      {showCelebration && <CelebrationOverlay />}

      {/* Compact top brand header */}
      <header className="mb-3 flex w-full max-w-lg items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pz-tomato font-display text-xs font-bold tracking-wider text-white shadow-sm">
            PZ
          </span>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold text-pz-ink sm:text-[15px]">
              {restaurantName}
            </p>
            <p className="text-[11px] font-bold text-pz-muted">Customer Feedback</p>
          </div>
        </div>

        {table.verified && table.label ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pz-basil/30 bg-pz-basil-soft px-3 py-1 text-xs font-extrabold text-pz-basil shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5" />
            {table.label}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-pz-dough bg-white/80 px-2.5 py-1 text-[11px] font-bold text-pz-muted">
            <MapPin className="h-3 w-3" />
            Begumpet
          </span>
        )}
      </header>

      {/* Main interactive card */}
      <main className="w-full max-w-lg flex-1 flex flex-col justify-center">
        <div className="w-full rounded-[2rem] border-2 border-pz-dough/90 bg-pz-card/95 p-5 sm:p-7 pz-shadow-card backdrop-blur-sm">
          <AnimatePresence mode="wait" initial={false}>
            {/* ================= WELCOME ================= */}
            {stage === "welcome" && (
              <motion.section
                key="welcome"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="flex flex-col items-center text-center"
              >
                {invalidQrNotice && (
                  <div className="mb-4 flex w-full items-start gap-2 rounded-2xl border border-pz-crust bg-pz-butter/85 px-3.5 py-2.5 text-left text-xs font-semibold text-pz-ink-soft">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pz-cheese-deep" />
                    <span>
                      That QR code isn&apos;t active right now, so we&apos;re opening walk-in
                      feedback instead.
                    </span>
                  </div>
                )}

                <div className="relative flex items-center justify-center">
                  <ChefMascot mood="welcome" size="lg" />
                  {/* Settled miniature tossed pizza badge */}
                  <motion.div
                    initial={prefersReducedMotion ? {} : { scale: 0, rotate: -25 }}
                    animate={{ scale: 1, rotate: -8 }}
                    transition={{ delay: 0.25, type: "spring", stiffness: 260, damping: 18 }}
                    className="absolute -bottom-1 -right-2 h-16 w-16 rounded-full bg-white p-1 shadow-md ring-2 ring-pz-cheese"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/mascot/pizza-toss.jpg"
                      alt="Pizza Zone signature pizza"
                      className="h-full w-full rounded-full object-contain mix-blend-multiply"
                    />
                  </motion.div>
                </div>

                {table.verified && table.label && (
                  <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-pz-basil-soft px-3.5 py-1 text-xs font-extrabold text-pz-basil">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Serving {table.label}
                    {table.section ? ` • ${table.section}` : ""}
                  </span>
                )}

                <h1 className="mt-4 font-display text-3xl font-bold leading-tight text-pz-ink sm:text-[34px]">
                  Hey there, Pizza Lover!
                </h1>
                <p className="mt-2.5 font-display text-lg font-medium text-pz-ink-soft sm:text-xl">
                  How was your experience at Pizza Zone?
                </p>
                <p className="mt-1.5 max-w-xs text-sm font-medium text-pz-muted">
                  Let&apos;s make your next visit even better!
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setDirection(1);
                    setStepIndex(0);
                    setStage("questions");
                  }}
                  className="mt-6 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-pz-tomato px-6 py-4 font-display text-xl font-bold text-white pz-shadow-btn transition hover:bg-pz-sauce focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pz-tomato"
                >
                  Let&apos;s Go!
                  <ArrowRight className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setStage("intro")}
                  className="mt-3 text-xs font-bold text-pz-muted transition hover:text-pz-ink-soft"
                >
                  Replay pizza intro
                </button>
              </motion.section>
            )}

            {/* ================= ONE QUESTION AT A TIME ================= */}
            {stage === "questions" && (
              <motion.section
                key="questions-container"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                className="flex flex-col"
              >
                {/* Pinned 8-slice pizza progress indicator */}
                <PizzaProgressBar
                  currentStep={stepIndex + 1}
                  filledSlices={Math.min(
                    TOTAL_QUESTIONS,
                    RATING_QUESTIONS.filter((q) => Boolean(answers[q.id])).length +
                      (suggestions.length > 0 || comments.trim().length > 0 ? 1 : 0),
                  )}
                  topicLabel={currentRatingQuestion ? currentRatingQuestion.shortLabel : "Notes"}
                />

                {/* Chef mascot reacts live */}
                <div className="mt-4 mb-4">
                  <ChefMascot
                    mood={currentMood}
                    size="sm"
                    speechText={currentSpeechText}
                    tone={speechTone}
                  />
                </div>

                {/* Animated single-question body */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentRatingQuestion ? currentRatingQuestion.id : "additional-feedback"}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, x: direction * 26 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: direction * -26 }
                    }
                    transition={{ duration: 0.24, ease: "easeOut" }}
                  >
                    {currentRatingQuestion ? (
                      <>
                        <h2 className="text-center font-display text-xl font-bold leading-snug text-pz-ink sm:text-2xl">
                          {currentRatingQuestion.prompt}
                        </h2>
                        <p className="mt-1 text-center text-xs font-semibold text-pz-muted sm:text-sm">
                          {currentRatingQuestion.helperText}
                        </p>

                        <div
                          className="mt-4 flex flex-col gap-2.5"
                          role="radiogroup"
                          aria-label={currentRatingQuestion.prompt}
                        >
                          {currentRatingQuestion.options.map((opt) => {
                            const selected = answers[currentRatingQuestion.id] === opt.value;
                            const selectedStyles =
                              opt.sentiment === "positive"
                                ? "border-pz-cheese bg-[#FFF8E2] text-pz-ink pz-shadow-option-selected"
                                : opt.sentiment === "average"
                                  ? "border-pz-crust bg-[#FFF5E6] text-pz-ink pz-shadow-option-selected"
                                  : "border-[#DF9B8E] bg-[#FFF1EC] text-pz-ink pz-shadow-option-selected";

                            return (
                              <motion.button
                                key={opt.value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                                onClick={() => {
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [currentRatingQuestion.id]: opt.value,
                                  }));
                                }}
                                className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pz-tomato ${
                                  selected
                                    ? selectedStyles
                                    : "border-pz-dough bg-white text-pz-ink pz-shadow-option hover:border-pz-crust hover:bg-pz-cream"
                                }`}
                              >
                                <span className="text-[15px] font-bold leading-snug sm:text-base">
                                  {opt.label}
                                </span>

                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                    selected
                                      ? opt.sentiment === "positive"
                                        ? "border-pz-basil bg-pz-basil text-white"
                                        : opt.sentiment === "average"
                                          ? "border-pz-cheese-deep bg-pz-cheese text-pz-ink"
                                          : "border-pz-tomato bg-pz-tomato text-white"
                                      : "border-pz-crust bg-white"
                                  }`}
                                >
                                  {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </motion.button>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      /* QUESTION 8 — Additional Feedback */
                      <>
                        <h2 className="text-center font-display text-xl font-bold leading-snug text-pz-ink sm:text-2xl">
                          {ADDITIONAL_FEEDBACK_PROMPT}
                        </h2>
                        <p className="mt-1 text-center text-xs font-semibold text-pz-muted sm:text-sm">
                          Tap quick suggestions or add a short note — totally optional!
                        </p>

                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          {SUGGESTION_CHIPS.map((chip) => {
                            const active = suggestions.includes(chip);
                            const isPositiveChip = chip === "Everything was great!";
                            return (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => toggleSuggestion(chip)}
                                aria-pressed={active}
                                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-xs font-extrabold transition sm:text-[13px] ${
                                  active
                                    ? isPositiveChip
                                      ? "border-pz-basil bg-pz-basil-soft text-pz-basil shadow-sm"
                                      : "border-pz-tomato bg-pz-tomato-soft text-pz-sauce shadow-sm"
                                    : "border-pz-dough bg-white text-pz-ink-soft hover:border-pz-crust hover:bg-pz-cream"
                                }`}
                              >
                                {active && <Check className="h-3.5 w-3.5" />}
                                {chip}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-4">
                          <label htmlFor="pz-comments" className="sr-only">
                            Additional feedback comments
                          </label>
                          <textarea
                            id="pz-comments"
                            rows={3}
                            maxLength={1200}
                            value={comments}
                            onChange={(e) => setComments(e.target.value)}
                            placeholder={ADDITIONAL_FEEDBACK_PLACEHOLDER}
                            className="w-full resize-none rounded-2xl border-2 border-pz-dough bg-white px-4 py-3 text-[15px] leading-relaxed text-pz-ink placeholder:text-pz-muted focus:border-pz-cheese focus:outline-none"
                          />
                          <p className="mt-1 text-right text-[11px] font-bold text-pz-muted">
                            {comments.length}/1200
                          </p>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>

                {submitError && (
                  <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#E5B0A6] bg-[#FFF0EC] p-3 text-xs font-bold text-pz-sauce">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Back / Skip / Next Controls */}
                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={isSubmitting}
                    className="inline-flex min-h-12 items-center justify-center gap-1 rounded-2xl border-2 border-pz-dough bg-white px-4 py-3 text-sm font-extrabold text-pz-ink-soft transition hover:border-pz-crust hover:bg-pz-cream disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>

                  {!currentRatingQuestion && (
                    <button
                      type="button"
                      onClick={handleSkipAdditional}
                      disabled={isSubmitting}
                      className="inline-flex min-h-12 items-center justify-center gap-1 rounded-2xl border-2 border-pz-dough bg-pz-cream px-3.5 py-3 text-sm font-extrabold text-pz-ink-soft transition hover:bg-pz-butter disabled:opacity-50"
                    >
                      <SkipForward className="h-4 w-4" />
                      Skip
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleNextFromQuestion}
                    disabled={
                      isSubmitting ||
                      (Boolean(currentRatingQuestion) && !selectedCurrentOption)
                    }
                    className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 font-display text-base font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pz-tomato sm:text-lg ${
                      (currentRatingQuestion && !selectedCurrentOption) || isSubmitting
                        ? "cursor-not-allowed bg-pz-dough text-pz-muted"
                        : "bg-pz-tomato text-white pz-shadow-btn hover:bg-pz-sauce"
                    }`}
                  >
                    {isSubmitting ? (
                      "Sending..."
                    ) : currentRatingQuestion ? (
                      <>
                        Next
                        <ArrowRight className="h-4 w-4" />
                      </>
                    ) : currentClassification?.classification === "negative" ? (
                      <>
                        Continue
                        <ArrowRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Send My Feedback
                        <Send className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </motion.section>
            )}

            {/* ================= APOLOGY RECOVERY SCREEN ================= */}
            {stage === "apology" && (
              <motion.section
                key="apology"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="flex flex-col items-center text-center"
              >
                <ChefMascot mood="apologetic" size="lg" />

                <h2 className="mt-4 font-display text-2xl font-bold text-pz-ink sm:text-[28px]">
                  We&apos;re genuinely sorry!
                </h2>
                <p className="mt-2.5 max-w-sm text-[15px] font-semibold leading-relaxed text-pz-ink-soft">
                  That&apos;s not the experience we wanted you to have at Pizza Zone.
                </p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-pz-muted">
                  Thank you for telling us. Your feedback matters, and we want to make this
                  right.
                </p>

                {currentClassification && currentClassification.negativeAreas.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {currentClassification.negativeAreas.map((area) => (
                      <span
                        key={area}
                        className="rounded-full border border-[#E7C6BC] bg-[#FFF5F0] px-3 py-1 text-xs font-bold text-pz-ink-soft"
                      >
                        Noted: {area}
                      </span>
                    ))}
                  </div>
                )}

                {submitError && (
                  <div className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-[#E5B0A6] bg-[#FFF0EC] p-3 text-left text-xs font-bold text-pz-sauce">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSendApologyFeedback}
                  disabled={isSubmitting}
                  className="mt-6 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-pz-tomato px-6 py-3.5 font-display text-lg font-bold text-white pz-shadow-btn transition hover:bg-pz-sauce disabled:opacity-70"
                >
                  <Send className="h-4 w-4" />
                  {isSubmitting ? "Reaching our team..." : "Send My Feedback"}
                </button>

                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className="mt-3 text-xs font-bold text-pz-muted transition hover:text-pz-ink-soft"
                >
                  ← Edit my answers
                </button>
              </motion.section>
            )}

            {/* ================= APOLOGY SUBMITTED CONFIRMATION ================= */}
            {stage === "apologySent" && (
              <motion.section
                key="apology-sent"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center text-center"
              >
                <ChefMascot mood="concerned" size="md" />

                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-pz-basil-soft px-3.5 py-1 text-xs font-extrabold text-pz-basil">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sent to our team
                </span>

                <h2 className="mt-3 font-display text-2xl font-bold text-pz-ink sm:text-[26px]">
                  Your feedback has reached our team.
                </h2>
                <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-pz-ink-soft">
                  Our team will connect with you shortly and do their best to help. We take
                  every concern seriously and are constantly working to make things better.
                </p>

                {table.verified && table.label && (
                  <p className="mt-3 rounded-xl bg-white/85 px-3.5 py-2 text-xs font-bold text-pz-muted border border-pz-dough">
                    Shared securely for {table.label}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setStage("googleReview")}
                  className="mt-6 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-pz-tomato px-6 py-3.5 font-display text-lg font-bold text-white pz-shadow-btn transition hover:bg-pz-sauce"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              </motion.section>
            )}

            {/* ================= EQUAL GOOGLE REVIEW INVITE ================= */}
            {stage === "googleReview" && (
              <motion.section
                key="google-review"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <GoogleReviewCard
                  googleReviewUrl={googleReviewUrl}
                  initialDraft={draftText}
                  onMaybeLater={goToDone}
                  onOpenedReview={goToDone}
                />
              </motion.section>
            )}

            {/* ================= COMPLETION SCREEN ================= */}
            {stage === "done" && (
              <motion.section
                key="done"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="flex flex-col items-center text-center"
              >
                <ChefMascot mood="thankyou" size="lg" />

                <h2 className="mt-4 font-display text-3xl font-bold text-pz-ink sm:text-[34px]">
                  Thanks a Pizza-Lot!
                </h2>
                <p className="mt-2 max-w-xs text-[15px] font-semibold leading-relaxed text-pz-ink-soft">
                  We&apos;re happy you shared your thoughts with us.
                </p>
                <p className="mt-1.5 text-xs font-bold text-pz-muted">
                  See you again soon at {restaurantName}!
                </p>

                <button
                  type="button"
                  onClick={resetExperience}
                  className="mt-6 inline-flex min-h-13 w-full items-center justify-center rounded-2xl bg-pz-tomato px-6 py-3.5 font-display text-lg font-bold text-white pz-shadow-btn transition hover:bg-pz-sauce"
                >
                  Done
                </button>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* Tiny discreet step footer */}
        <footer className="mt-4 flex flex-col items-center gap-0.5 text-center text-[11px] font-bold text-pz-muted">
          <span>
            {stage === "questions"
              ? `Step ${stepIndex + 1} of ${TOTAL_QUESTIONS} • Takes under 1 minute`
              : restaurantName}
          </span>
          {frontendOnly && (
            <span className="text-[10px] font-semibold opacity-75">
              Preview mode — no backend connected yet
            </span>
          )}
        </footer>
      </main>
    </div>
  );
}
