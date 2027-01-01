import { z } from "zod";
import {
  getQuestionById,
  SUGGESTION_CHIPS,
  type RatingQuestionId,
} from "./feedback-config";
import { isValidHttpsUrl } from "./format";

function optionEnum(questionId: RatingQuestionId) {
  const values = getQuestionById(questionId).options.map((o) => o.value) as [
    string,
    ...string[],
  ];
  return z.enum(values);
}

// Strict schema: rejects any client-supplied tableId, tableNumber, classification, etc.
export const feedbackSubmissionSchema = z
  .object({
    submissionId: z.string().uuid(),
    answers: z
      .object({
        foodExperience: optionEnum("foodExperience"),
        foodQuality: optionEnum("foodQuality"),
        serviceExperience: optionEnum("serviceExperience"),
        staffBehaviour: optionEnum("staffBehaviour"),
        waitingTime: optionEnum("waitingTime"),
        ambience: optionEnum("ambience"),
        valueForMoney: optionEnum("valueForMoney"),
      })
      .strict(),
    comments: z.string().max(1200).optional().default(""),
    suggestions: z
      .array(z.enum(SUGGESTION_CHIPS))
      .max(SUGGESTION_CHIPS.length)
      .optional()
      .default([]),
  })
  .strict();

export const staffLoginSchema = z
  .object({
    username: z.string().trim().min(2).max(50),
    password: z.string().min(1).max(200),
  })
  .strict();

export const staffSetupSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters.")
      .max(40, "Username must be under 40 characters.")
      .regex(/^[a-zA-Z0-9._-]+$/, "Use only letters, numbers, dots, underscores, or hyphens."),
    displayName: z.string().trim().min(2).max(60).optional().default("Restaurant Manager"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(200),
    setupToken: z.string().trim().optional(),
  })
  .strict();

export const createTableSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Table label is required.")
      .max(30, "Keep the table label concise."),
    section: z.string().trim().max(40).optional().default("Main Dining"),
  })
  .strict();

export const updateTableSchema = z
  .object({
    label: z.string().trim().min(2).max(30).optional(),
    section: z.string().trim().max(40).optional(),
    isActive: z.boolean().optional(),
    rotateToken: z.boolean().optional(),
  })
  .strict();

export const updateFeedbackStatusSchema = z
  .object({
    status: z.enum(["new", "acknowledged", "resolved"]).optional(),
    staffNote: z.string().max(600).optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    googleReviewUrl: z
      .string()
      .trim()
      .max(500)
      .refine((val) => val === "" || isValidHttpsUrl(val), {
        message: "Google Review URL must be empty or a valid https:// link.",
      }),
    restaurantName: z.string().trim().min(2).max(80).optional(),
  })
  .strict();
