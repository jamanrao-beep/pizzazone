"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";

interface OpeningAnimationProps {
  onComplete: () => void;
}

const INTRO_DURATION_SECONDS = 5.74;

export function OpeningAnimation({ onComplete }: OpeningAnimationProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const [fadingOut, setFadingOut] = useState(false);

  function startSmoothExit() {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 650);
  }

  function skipImmediately() {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }

  useEffect(() => {
    completedRef.current = false;

    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(() => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      }, 1000);
      return () => window.clearTimeout(quickTimer);
    }

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // If autoplay is blocked by browser battery/data mode, safety timer below transitions gently
        });
      }
    }

    // Gentle fallback if autoplay is blocked or slow to complete
    const fallbackTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        setFadingOut(true);
        window.setTimeout(() => {
          onComplete();
        }, 650);
      }
    }, 7400);

    return () => window.clearTimeout(fallbackTimer);
  }, [onComplete, prefersReducedMotion]);

  return (
    <motion.div
      key="intro-screen"
      initial={{ opacity: 0 }}
      animate={fadingOut ? { opacity: 0, scale: 0.99 } : { opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: fadingOut ? 0.65 : 0.45, ease: "easeInOut" }}
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden pz-warm-canvas px-5 py-8"
    >
      {/* Skip option always reachable right away */}
      <button
        type="button"
        onClick={skipImmediately}
        className="absolute right-4 top-4 z-30 inline-flex items-center gap-1 rounded-full border border-pz-crust bg-white/85 px-3.5 py-2 text-xs font-bold text-pz-ink-soft shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-pz-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pz-tomato"
      >
        Skip intro
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      {/* Brand pill */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="mb-5 rounded-full border border-pz-dough bg-white/85 px-4 py-1.5 shadow-sm backdrop-blur-sm"
      >
        <span className="font-display text-sm font-semibold tracking-wide text-pz-sauce">
          Pizza Zone • Begumpet
        </span>
      </motion.div>

      {/* Stacked centerpiece: edited pizza-making clip in the middle above the chef */}
      <div className="relative flex w-full max-w-sm flex-col items-center">
        {/* Soft warm glow behind the video window */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 h-52 w-76 rounded-full bg-pz-cheese-light/45 blur-2xl"
        />

        {/* Video frame card */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.95 }}
          animate={
            fadingOut
              ? { opacity: 0, y: -6, scale: 0.985 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          transition={{ duration: fadingOut ? 0.6 : 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full overflow-hidden rounded-[1.75rem] border-4 border-white bg-[#FFF4E3] p-1.5 shadow-[0_20px_42px_-16px_rgba(120,62,24,0.3)] ring-2 ring-pz-cheese/65"
        >
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[1.3rem] bg-[#FFF8EE]">
            {prefersReducedMotion ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/mascot/pizza-prep-poster.jpg"
                alt="Freshly baked Pizza Zone pizza"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <video
                ref={videoRef}
                src="/mascot/pizza-prep-intro.mp4"
                poster="/mascot/pizza-prep-poster.jpg"
                autoPlay
                muted
                playsInline
                preload="auto"
                onTimeUpdate={(e) => {
                  const el = e.currentTarget;
                  if (
                    !completedRef.current &&
                    Number.isFinite(el.duration) &&
                    el.duration > 0 &&
                    el.duration - el.currentTime <= 0.55
                  ) {
                    startSmoothExit();
                  }
                }}
                onEnded={startSmoothExit}
                className="h-full w-full object-cover"
                aria-label="Animated pizza tossing and baking preview"
              />
            )}

            {/* Soft warm cream inner vignette so the clip harmonizes with the page */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[1.3rem] shadow-[inset_0_0_26px_rgba(255,248,238,0.36)]"
            />
          </div>

          {/* Gentle golden progress shimmer synced with the edited ~5.74s clip */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: INTRO_DURATION_SECONDS, ease: "linear" }}
              style={{ transformOrigin: "0% 50%" }}
              className="mt-1.5 h-1.5 w-full rounded-full pz-cheese-track"
            />
          )}
        </motion.div>

        {/* Chef mascot neatly positioned right below the video */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.9 }}
          animate={
            fadingOut
              ? { opacity: 0.35, y: 4, scale: 0.98 }
              : prefersReducedMotion
                ? { opacity: 1, y: 0, scale: 1 }
                : { opacity: 1, y: [18, -4, 0], scale: [0.9, 1.03, 1] }
          }
          transition={{ duration: fadingOut ? 0.6 : 0.7, ease: "easeOut" }}
          className="relative z-20 -mt-7 h-32 w-32 rounded-full bg-[#FFF9F1] p-1.5 ring-4 ring-pz-blush/55 shadow-lg sm:h-36 sm:w-36"
        >
          <div className="h-full w-full overflow-hidden rounded-full bg-[#FFF9F1]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mascot/chef-welcome.jpg"
              alt="Pizza Zone chef welcoming you"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover pz-mascot-blend select-none"
              draggable={false}
            />
          </div>
        </motion.div>
      </div>

      {/* Warm caption */}
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={fadingOut ? { opacity: 0, y: 4 } : { opacity: 1, y: 0 }}
        transition={{ delay: fadingOut ? 0 : 0.35, duration: fadingOut ? 0.45 : 0.5 }}
        className="mt-4 font-display text-lg font-semibold text-pz-ink sm:text-xl"
      >
        Fresh out of the oven for you...
      </motion.p>
    </motion.div>
  );
}
