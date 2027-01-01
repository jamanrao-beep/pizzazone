import { describe, expect, it } from "vitest";
import {
  classifyFeedback,
  moodFromSentiment,
  RATING_QUESTIONS,
  type RatingAnswers,
} from "@/lib/feedback-config";
import { buildSuggestedReviewDraft, isValidHttpsUrl } from "@/lib/format";
import { feedbackSubmissionSchema } from "@/lib/validation";

const ALL_GREAT: RatingAnswers = {
  foodExperience: "absolutely_delicious",
  foodQuality: "excellent",
  serviceExperience: "super_friendly",
  staffBehaviour: "extremely_polite",
  waitingTime: "very_quick",
  ambience: "loved_the_vibe",
  valueForMoney: "absolutely",
};

describe("feedback configuration and classification", () => {
  it("contains all 7 rating questions with exact non-empty options", () => {
    expect(RATING_QUESTIONS).toHaveLength(7);
    for (const q of RATING_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(4);
      expect(q.prompt.length).toBeGreaterThan(8);
    }
  });

  it("classifies enthusiastic answers as positive", () => {
    const result = classifyFeedback(ALL_GREAT);
    expect(result.classification).toBe("positive");
    expect(result.averageScore).toBe(5);
    expect(result.negativeCount).toBe(0);
    expect(result.negativeAreas).toEqual([]);
  });

  it("classifies mixed average answers without negative selections as average", () => {
    const result = classifyFeedback({
      foodExperience: "okay",
      foodQuality: "average",
      serviceExperience: "average",
      staffBehaviour: "friendly",
      waitingTime: "reasonable",
      ambience: "average",
      valueForMoney: "average",
    });
    expect(result.classification).toBe("average");
    expect(result.negativeCount).toBe(0);
  });

  it("classifies any single negative rating as negative and tracks the flagged area", () => {
    const result = classifyFeedback({
      ...ALL_GREAT,
      waitingTime: "too_slow",
    });
    expect(result.classification).toBe("negative");
    expect(result.negativeCount).toBe(1);
    expect(result.negativeAreas).toContain("Wait Time");
  });

  it("maps sentiment directly to respectful chef moods", () => {
    expect(moodFromSentiment("positive")).toBe("excited");
    expect(moodFromSentiment("average")).toBe("thinking");
    expect(moodFromSentiment("negative")).toBe("concerned");
  });

  it("builds a warm natural draft for positive visits containing the guest's comments", () => {
    const draft = buildSuggestedReviewDraft(
      ALL_GREAT,
      ["Everything was great!"],
      "Loved the margherita crust!",
    );
    expect(draft).toContain("Pizza Zone, Begumpet");
    expect(draft).toContain("enjoyed");
    expect(draft).toContain("the delicious food");
    expect(draft).toContain("Loved the margherita crust!");
  });

  it("frames mixed visits by leading with positives before humbly noting areas to improve", () => {
    const draft = buildSuggestedReviewDraft(
      {
        ...ALL_GREAT,
        waitingTime: "too_slow",
        foodQuality: "below_expectations",
      },
      ["Faster service."],
      "",
    );
    const positiveIndex = draft.indexOf("I appreciated");
    const negativeIndex = draft.indexOf("A few things could have been better");
    expect(positiveIndex).toBeGreaterThan(-1);
    expect(negativeIndex).toBeGreaterThan(positiveIndex);
    expect(draft).toContain("food quality and waiting time");
    expect(draft).toContain("shared my feedback directly with the team");
  });

  it("frames all-negative visits honestly and humbly without inventing praise", () => {
    const draft = buildSuggestedReviewDraft(
      {
        foodExperience: "not_satisfied",
        foodQuality: "poor",
        serviceExperience: "not_satisfactory",
        staffBehaviour: "not_happy",
        waitingTime: "too_slow",
        ambience: "could_be_improved",
        valueForMoney: "not_really",
      },
      [],
      "",
    );
    expect(draft).not.toContain("I appreciated");
    expect(draft).not.toContain("I enjoyed");
    expect(draft).toContain("didn't go as hoped");
    expect(draft).toContain("work on making things better");
  });

  it("validates HTTPS URLs strictly for Google Review link configuration", () => {
    expect(isValidHttpsUrl("https://g.page/r/example/review")).toBe(true);
    expect(isValidHttpsUrl("http://insecure.example.com")).toBe(false);
    expect(isValidHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpsUrl("")).toBe(false);
  });

  it("strictly rejects client-supplied tableId or tableNumber in feedback submission payload", () => {
    const tampered = {
      submissionId: "550e8400-e29b-41d4-a716-446655440000",
      answers: ALL_GREAT,
      tableNumber: "Table 02",
    };
    const parsed = feedbackSubmissionSchema.safeParse(tampered);
    expect(parsed.success).toBe(false);
  });
});
