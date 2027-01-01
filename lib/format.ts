import {
  getOptionForAnswer,
  type RatingAnswers,
  type RatingQuestionId,
} from "./feedback-config";

export function formatRestaurantDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatRelativeMinutes(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function capitalizeSentence(text: string): string {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const POSITIVE_PHRASES: Record<RatingQuestionId, { strong: string; regular: string }> = {
  foodExperience: { strong: "the delicious food", regular: "the food" },
  foodQuality: { strong: "the food quality", regular: "the good food quality" },
  serviceExperience: { strong: "the friendly, helpful service", regular: "the good service" },
  staffBehaviour: { strong: "the warm, polite staff", regular: "the friendly staff" },
  waitingTime: { strong: "the quick wait time", regular: "the reasonable wait time" },
  ambience: { strong: "the great ambience", regular: "the nice atmosphere" },
  valueForMoney: { strong: "the value for money", regular: "the fair value" },
};

const AREA_NOUNS: Record<RatingQuestionId, string> = {
  foodExperience: "food",
  foodQuality: "food quality",
  serviceExperience: "service",
  staffBehaviour: "staff experience",
  waitingTime: "waiting time",
  ambience: "ambience",
  valueForMoney: "value for money",
};

const QUESTION_ORDER: RatingQuestionId[] = [
  "foodExperience",
  "foodQuality",
  "serviceExperience",
  "staffBehaviour",
  "waitingTime",
  "ambience",
  "valueForMoney",
];

export function buildSuggestedReviewDraft(
  answers: Partial<RatingAnswers>,
  suggestions: string[],
  comments: string,
): string {
  const positives: string[] = [];
  const averages: string[] = [];
  const negatives: string[] = [];

  for (const id of QUESTION_ORDER) {
    const value = answers[id];
    if (!value) continue;
    const option = getOptionForAnswer(id, value);
    if (!option) continue;

    if (option.sentiment === "positive") {
      positives.push(
        option.score >= 5 ? POSITIVE_PHRASES[id].strong : POSITIVE_PHRASES[id].regular,
      );
    } else if (option.sentiment === "average") {
      averages.push(AREA_NOUNS[id]);
    } else {
      negatives.push(AREA_NOUNS[id]);
    }
  }

  const sentences: string[] = [];

  if (positives.length > 0 && negatives.length === 0 && averages.length === 0) {
    sentences.push(
      `Visited Pizza Zone, Begumpet and had a really nice experience! I enjoyed ${joinNaturalList(positives)}.`,
    );
  } else if (positives.length > 0) {
    sentences.push(
      `Visited Pizza Zone, Begumpet. I appreciated ${joinNaturalList(positives)}.`,
    );
    if (negatives.length > 0) {
      sentences.push(
        `A few things could have been better this time, especially ${joinNaturalList(negatives)}.`,
      );
      sentences.push(
        "I shared my feedback directly with the team so they can look into it and improve.",
      );
    } else if (averages.length > 0) {
      sentences.push(
        `${capitalizeSentence(joinNaturalList(averages))} felt about average and could be even better.`,
      );
    }
  } else if (negatives.length > 0) {
    sentences.push(
      `Visited Pizza Zone, Begumpet. My visit didn't go as hoped this time, especially with ${joinNaturalList(negatives)}.`,
    );
    sentences.push(
      "I've shared my feedback with the team so they can look into it and work on making things better.",
    );
  } else if (averages.length > 0) {
    sentences.push(
      `Visited Pizza Zone, Begumpet. Overall, my visit was okay — ${joinNaturalList(averages)} felt about average and could be a bit better.`,
    );
  } else {
    sentences.push("Visited Pizza Zone, Begumpet.");
  }

  const trimmedComments = comments.trim();
  if (trimmedComments) {
    sentences.push(trimmedComments);
  } else {
    const actionableSuggestions = suggestions
      .filter((s) => s !== "Everything was great!")
      .map((s) => s.replace(/\.$/, "").toLowerCase());
    if (actionableSuggestions.length > 0) {
      sentences.push(`Suggestions for next time: ${joinNaturalList(actionableSuggestions)}.`);
    }
  }

  return sentences.join("\n\n");
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isValidHttpOrHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}
