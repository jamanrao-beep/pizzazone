"use client";

import { motion, useReducedMotion } from "framer-motion";
import { TOTAL_QUESTIONS } from "@/lib/feedback-config";

interface PizzaProgressBarProps {
  currentStep: number; // 1-based (1..8)
  filledSlices: number; // 0..8 answered questions so far
  topicLabel: string;
}

const CX = 50;
const CY = 50;
const R_PAN = 46;
const R_CRUST = 42.5;
const R_SAUCE = 35.5;
const R_CHEESE = 32.8;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function wedgePath(rOuter: number, startDeg: number, endDeg: number, rInner = 0): string {
  const startOuter = polarToCartesian(CX, CY, rOuter, startDeg);
  const endOuter = polarToCartesian(CX, CY, rOuter, endDeg);
  if (rInner <= 0) {
    return [
      `M ${CX} ${CY}`,
      `L ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 0 1 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
      "Z",
    ].join(" ");
  }
  const startInner = polarToCartesian(CX, CY, rInner, endDeg);
  const endInner = polarToCartesian(CX, CY, rInner, startDeg);
  return [
    `M ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
    `L ${startInner.x.toFixed(2)} ${startInner.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${endInner.x.toFixed(2)} ${endInner.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

interface SliceData {
  index: number;
  startDeg: number;
  endDeg: number;
  midRad: number;
  pepperoniPos: { x: number; y: number };
  crustSpot: { x: number; y: number };
  basilPos: { x: number; y: number; rot: number } | null;
  olivePos: { x: number; y: number } | null;
}

const SLICES: SliceData[] = Array.from({ length: TOTAL_QUESTIONS }, (_, i) => {
  const startDeg = -90 + i * 45;
  const endDeg = startDeg + 45;
  const midDeg = startDeg + 22.5;
  const midRad = (midDeg * Math.PI) / 180;
  return {
    index: i,
    startDeg,
    endDeg,
    midRad,
    pepperoniPos: polarToCartesian(CX, CY, i % 2 === 0 ? 22.5 : 19.5, midDeg + (i % 2 === 0 ? -4 : 5)),
    crustSpot: polarToCartesian(CX, CY, 39.2, midDeg + (i % 2 === 0 ? 6 : -6)),
    basilPos: i % 2 === 0 ? { ...polarToCartesian(CX, CY, 13.5, midDeg + 9), rot: midDeg + 35 } : null,
    olivePos: i % 2 === 1 ? polarToCartesian(CX, CY, 27.5, midDeg - 8) : null,
  };
});

export function PizzaProgressBar({
  currentStep,
  filledSlices,
  topicLabel,
}: PizzaProgressBarProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const clampedStep = Math.max(1, Math.min(TOTAL_QUESTIONS, currentStep));
  const clampedFilled = Math.max(0, Math.min(TOTAL_QUESTIONS, filledSlices));
  const isCompletePizza = clampedFilled === TOTAL_QUESTIONS;

  const statusText = isCompletePizza
    ? "Full pizza ready!"
    : clampedFilled === 0
      ? "Add your first slice!"
      : `${clampedFilled} of ${TOTAL_QUESTIONS} slices added`;

  return (
    <div
      className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-pz-dough/90 bg-white/85 px-3.5 py-2.5 shadow-sm"
      aria-label={`Question ${clampedStep} of ${TOTAL_QUESTIONS}, ${clampedFilled} of ${TOTAL_QUESTIONS} pizza slices added`}
    >
      {/* Left: Question counter + slim 8-segment cheese bar */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-sm font-bold tracking-wide text-pz-ink sm:text-[15px]">
            Question {clampedStep} of {TOTAL_QUESTIONS}
          </span>
          <span className="rounded-full bg-pz-dough/80 px-2.5 py-0.5 text-[11px] font-extrabold text-pz-ink-soft">
            {topicLabel}
          </span>
        </div>

        {/* 8 discrete slice segments */}
        <div className="grid grid-cols-8 gap-1" aria-hidden="true">
          {SLICES.map((slice) => {
            const filled = slice.index < clampedFilled;
            const isCurrent = slice.index === clampedStep - 1 && !filled;
            return (
              <motion.span
                key={slice.index}
                animate={
                  filled && !prefersReducedMotion
                    ? { scaleY: [1, 1.35, 1] }
                    : { scaleY: 1 }
                }
                transition={{ duration: 0.3 }}
                className={`block h-2 rounded-full transition-colors duration-300 ${
                  filled
                    ? "pz-cheese-track ring-1 ring-pz-cheese-deep/40"
                    : isCurrent
                      ? "bg-pz-cheese-light/70 ring-1 ring-pz-cheese/60"
                      : "bg-pz-dough/75"
                }`}
              />
            );
          })}
        </div>

        <p className="text-[11px] font-bold text-pz-muted">{statusText}</p>
      </div>

      {/* Right: Interactive 8-slice build-your-pizza SVG pan */}
      <motion.div
        animate={
          isCompletePizza && !prefersReducedMotion
            ? { scale: [1, 1.09, 1], rotate: [0, 8, -4, 0] }
            : { scale: 1, rotate: 0 }
        }
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`relative h-[70px] w-[70px] shrink-0 rounded-full p-0.5 transition-shadow duration-500 sm:h-[78px] sm:w-[78px] ${
          isCompletePizza
            ? "shadow-[0_0_0_3px_rgba(246,185,59,0.7),0_8px_18px_-6px_rgba(217,145,22,0.55)]"
            : "shadow-inner"
        }`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
          {/* Warm wooden/dough pan base */}
          <circle
            cx={CX}
            cy={CY}
            r={R_PAN}
            fill="#F6E8D5"
            stroke="#DFC19A"
            strokeWidth="2.5"
          />

          {/* Faint dashed 8-slice guide outlines for empty slots */}
          {SLICES.map((slice) => (
            <path
              key={`guide-${slice.index}`}
              d={wedgePath(R_CRUST, slice.startDeg, slice.endDeg)}
              fill="none"
              stroke="#E2C7A3"
              strokeWidth="1"
              strokeDasharray="2.5 2.5"
            />
          ))}

          {/* Active baked slices (pop in one by one after every question!) */}
          {SLICES.map((slice) => {
            const isFilled = slice.index < clampedFilled;
            const offsetX = Math.cos(slice.midRad) * 8;
            const offsetY = Math.sin(slice.midRad) * 8;

            return (
              <motion.g
                key={`slice-${slice.index}`}
                initial={false}
                animate={
                  isFilled
                    ? { opacity: 1, x: 0, y: 0, scale: 1 }
                    : { opacity: 0, x: offsetX, y: offsetY, scale: 0.5 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 360, damping: 22 }
                }
                style={{ transformOrigin: `${CX}px ${CY}px` }}
              >
                {/* Golden crust outer ring */}
                <path
                  d={wedgePath(R_CRUST, slice.startDeg, slice.endDeg, R_SAUCE - 0.5)}
                  fill="#DC8F3C"
                  stroke="#3E241B"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Toasted crust blister spot */}
                <circle
                  cx={slice.crustSpot.x}
                  cy={slice.crustSpot.y}
                  r="1.9"
                  fill="#B46924"
                  opacity="0.7"
                />
                {/* Rich tomato sauce edge */}
                <path
                  d={wedgePath(R_SAUCE, slice.startDeg, slice.endDeg)}
                  fill="#D93829"
                  stroke="#3E241B"
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                {/* Melted golden cheese wedge */}
                <path
                  d={wedgePath(R_CHEESE, slice.startDeg, slice.endDeg)}
                  fill={slice.index % 2 === 0 ? "#F6B93B" : "#F8C452"}
                />
                {/* Pepperoni round */}
                <circle
                  cx={slice.pepperoniPos.x}
                  cy={slice.pepperoniPos.y}
                  r="4.4"
                  fill="#D93829"
                  stroke="#3E241B"
                  strokeWidth="0.95"
                />
                <circle
                  cx={slice.pepperoniPos.x - 1.1}
                  cy={slice.pepperoniPos.y - 1.1}
                  r="0.85"
                  fill="#FF9F91"
                  opacity="0.7"
                />
                {/* Basil leaf or olive ring alternating across the 8 slices */}
                {slice.basilPos && (
                  <ellipse
                    cx={slice.basilPos.x}
                    cy={slice.basilPos.y}
                    rx="3.2"
                    ry="1.7"
                    fill="#4D8B55"
                    stroke="#3E241B"
                    strokeWidth="0.7"
                    transform={`rotate(${slice.basilPos.rot} ${slice.basilPos.x} ${slice.basilPos.y})`}
                  />
                )}
                {slice.olivePos && (
                  <circle
                    cx={slice.olivePos.x}
                    cy={slice.olivePos.y}
                    r="2.1"
                    fill="none"
                    stroke="#3E241B"
                    strokeWidth="1.5"
                  />
                )}
              </motion.g>
            );
          })}

          {/* Subtle center dot to tie all 8 slices together neatly */}
          {clampedFilled > 0 && (
            <circle cx={CX} cy={CY} r="1.4" fill="#3E241B" opacity="0.65" />
          )}

          {/* Soft count overlay when pan is empty (0/8) */}
          {clampedFilled === 0 && (
            <text
              x={CX}
              y={CY + 3.5}
              textAnchor="middle"
              fill="#926D5F"
              fontSize="12"
              fontWeight="800"
              style={{ fontFamily: "var(--font-fredoka), sans-serif" }}
            >
              0/8
            </text>
          )}
        </svg>
      </motion.div>
    </div>
  );
}
