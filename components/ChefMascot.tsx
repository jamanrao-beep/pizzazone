"use client";

import { AnimatePresence, motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import type { ChefMood } from "@/lib/feedback-config";

const MASCOT_SRC: Record<ChefMood, string> = {
  welcome: "/mascot/chef-welcome.jpg",
  excited: "/mascot/chef-excited.jpg",
  thinking: "/mascot/chef-thinking.jpg",
  asking: "/mascot/chef-asking.jpg",
  concerned: "/mascot/chef-concerned.jpg",
  apologetic: "/mascot/chef-apologetic.jpg",
  thankyou: "/mascot/chef-thankyou.jpg",
};

const MASCOT_ALT: Record<ChefMood, string> = {
  welcome: "Friendly Pizza Zone chef waving hello",
  excited: "Happy Pizza Zone chef celebrating with a pizza slice",
  thinking: "Thoughtful Pizza Zone chef listening carefully",
  asking: "Smiling Pizza Zone chef holding a wooden pizza peel",
  concerned: "Empathetic Pizza Zone chef looking genuinely concerned",
  apologetic: "Pizza Zone chef bowing warmly in sincere apology",
  thankyou: "Grateful Pizza Zone chef waving goodbye with hearts",
};

function getMoodAnimation(mood: ChefMood, reduced: boolean): TargetAndTransition {
  if (reduced) {
    return { y: 0, rotate: 0, scale: 1 };
  }
  switch (mood) {
    case "welcome":
      return {
        y: [0, -5, 0],
        rotate: [-1.5, 1.5, -1.5],
        transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" },
      };
    case "excited":
      return {
        y: [0, -10, 0, -5, 0],
        scale: [1, 1.045, 0.99, 1.02, 1],
        rotate: [0, -2.5, 2.5, -1, 0],
        transition: { duration: 1.8, repeat: Infinity, ease: "easeInOut" },
      };
    case "thinking":
      return {
        rotate: [-2.5, 2.5, -2.5],
        y: [0, -3, 0],
        transition: { duration: 3.4, repeat: Infinity, ease: "easeInOut" },
      };
    case "asking":
      return {
        y: [0, -4, 0],
        scale: [1, 1.015, 1],
        transition: { duration: 3.0, repeat: Infinity, ease: "easeInOut" },
      };
    case "concerned":
      return {
        y: [0, 3, 0],
        rotate: [0, -1, 0],
        transition: { duration: 3.6, repeat: Infinity, ease: "easeInOut" },
      };
    case "apologetic":
      return {
        y: [0, 8, 6, 8, 0],
        rotate: [0, 3.5, 2.5, 3.5, 0],
        scale: [1, 0.97, 0.975, 0.97, 1],
        transition: { duration: 3.0, repeat: Infinity, ease: "easeInOut" },
      };
    case "thankyou":
      return {
        y: [0, -6, 0],
        rotate: [-2, 2, -2],
        scale: [1, 1.02, 1],
        transition: { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
      };
  }
}

interface ChefMascotProps {
  mood: ChefMood;
  size?: "sm" | "md" | "lg";
  speechText?: string | null;
  tone?: "default" | "positive" | "average" | "concerned" | "apologetic";
}

const SIZE_CLASSES = {
  sm: "h-28 w-28 sm:h-32 sm:w-32",
  md: "h-36 w-36 sm:h-44 sm:w-44",
  lg: "h-48 w-48 sm:h-56 sm:w-56",
};

const HALO_CLASSES: Record<ChefMood, string> = {
  welcome: "bg-pz-blush-soft/90 ring-pz-blush/40",
  excited: "bg-pz-cheese-light/55 ring-pz-cheese/50",
  thinking: "bg-pz-butter/95 ring-pz-crust/70",
  asking: "bg-pz-blush-soft/80 ring-pz-dough",
  concerned: "bg-pz-peach ring-pz-crust/65",
  apologetic: "bg-[#FBE4DF]/80 ring-pz-blush/50",
  thankyou: "bg-pz-blush-soft/90 ring-pz-cheese/45",
};

const BUBBLE_TONE: Record<NonNullable<ChefMascotProps["tone"]>, string> = {
  default: "bg-white border-pz-dough text-pz-ink",
  positive: "bg-[#FFFDF5] border-pz-cheese text-pz-ink",
  average: "bg-[#FFFBF4] border-pz-crust text-pz-ink",
  concerned: "bg-[#FFF6F2] border-[#E8C5BA] text-pz-ink",
  apologetic: "bg-[#FFF8F5] border-[#E9C9C0] text-pz-ink",
};

export function ChefMascot({
  mood,
  size = "md",
  speechText,
  tone = "default",
}: ChefMascotProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      {/* Hidden preloader so mood swaps feel instantaneous on mobile networks */}
      <div className="hidden" aria-hidden="true">
        {Object.values(MASCOT_SRC).map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" loading="eager" decoding="sync" />
        ))}
      </div>

      <motion.div
        animate={getMoodAnimation(mood, prefersReducedMotion)}
        className={`relative ${SIZE_CLASSES[size]} rounded-full ring-4 p-1.5 flex items-center justify-center transition-colors duration-500 ${HALO_CLASSES[mood]}`}
        style={{ backgroundColor: "#FFF9F1" }}
      >
        {/* Subtle decorative aura for happy moods */}
        {mood === "excited" && !prefersReducedMotion && (
          <motion.span
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={{ scale: [0.95, 1.12, 0.95], opacity: [0.5, 0.15, 0.5] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full border-2 border-pz-cheese pointer-events-none"
          />
        )}

        <div className="relative h-full w-full overflow-hidden rounded-full bg-[#FFF9F1]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.img
              key={mood}
              src={MASCOT_SRC[mood]}
              alt={MASCOT_ALT[mood]}
              draggable={false}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -3 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="h-full w-full object-cover pz-mascot-blend select-none"
            />
          </AnimatePresence>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {speechText ? (
          <motion.div
            key={speechText}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className={`relative max-w-sm rounded-2xl border-2 px-4 py-2 text-center shadow-sm ${BUBBLE_TONE[tone]}`}
            role="status"
            aria-live="polite"
          >
            {/* Little speech bubble tail */}
            <span
              aria-hidden="true"
              className={`absolute -top-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rotate-45 border-l-2 border-t-2 ${BUBBLE_TONE[tone].split(" ")[0]} ${BUBBLE_TONE[tone].split(" ")[1]}`}
            />
            <p className="relative text-sm sm:text-[15px] font-semibold leading-snug">
              {speechText}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
