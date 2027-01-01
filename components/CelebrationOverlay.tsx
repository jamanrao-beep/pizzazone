"use client";

import { motion, useReducedMotion } from "framer-motion";

interface Piece {
  id: number;
  left: string;
  delay: number;
  duration: number;
  driftX: number;
  size: number;
  rotate: number;
  kind: "basil" | "confetti";
  color: string;
}

const CELEBRATION_PIECES: Piece[] = [
  { id: 1, left: "10%", delay: 0, duration: 2.6, driftX: 14, size: 10, rotate: 45, kind: "confetti", color: "#F6B93B" },
  { id: 2, left: "22%", delay: 0.2, duration: 2.9, driftX: -12, size: 13, rotate: 30, kind: "basil", color: "#4D8B55" },
  { id: 3, left: "34%", delay: 0.1, duration: 2.5, driftX: 18, size: 9, rotate: -35, kind: "confetti", color: "#D93829" },
  { id: 4, left: "48%", delay: 0.3, duration: 2.8, driftX: -14, size: 10, rotate: 60, kind: "confetti", color: "#F6B93B" },
  { id: 5, left: "62%", delay: 0.08, duration: 2.7, driftX: 12, size: 13, rotate: -28, kind: "basil", color: "#4D8B55" },
  { id: 6, left: "76%", delay: 0.25, duration: 2.6, driftX: -16, size: 9, rotate: 40, kind: "confetti", color: "#F7B2BD" },
  { id: 7, left: "88%", delay: 0.35, duration: 2.8, driftX: -10, size: 10, rotate: -50, kind: "confetti", color: "#4D8B55" },
];

export function CelebrationOverlay() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  if (prefersReducedMotion) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    >
      {CELEBRATION_PIECES.map((piece) => (
        <motion.div
          key={piece.id}
          initial={{ y: -32, x: 0, opacity: 0, rotate: 0, scale: 0.9 }}
          animate={{
            y: ["0vh", "82vh"],
            x: [0, piece.driftX, -piece.driftX * 0.4],
            opacity: [0, 0.9, 0.85, 0],
            rotate: [0, piece.rotate, piece.rotate * 2],
            scale: [0.9, 1, 0.92],
          }}
          transition={{
            duration: piece.duration,
            delay: piece.delay,
            ease: "easeOut",
          }}
          style={{ left: piece.left, position: "absolute", top: 0 }}
        >
          {piece.kind === "basil" ? (
            <svg width={piece.size} height={piece.size} viewBox="0 0 24 24">
              <path
                d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14z"
                fill={piece.color}
                stroke="#3E241B"
                strokeWidth="1.2"
              />
            </svg>
          ) : (
            <span
              className="block rounded-sm"
              style={{
                width: piece.size,
                height: piece.size * 0.65,
                backgroundColor: piece.color,
              }}
            />
          )}
        </motion.div>
      ))}
    </div>
  );
}
