export type Sentiment = "positive" | "average" | "negative";

export type ChefMood =
  | "welcome"
  | "excited"
  | "thinking"
  | "asking"
  | "concerned"
  | "apologetic"
  | "thankyou";

export type RatingQuestionId =
  | "foodExperience"
  | "foodQuality"
  | "serviceExperience"
  | "staffBehaviour"
  | "waitingTime"
  | "ambience"
  | "valueForMoney";

export type QuestionId = RatingQuestionId | "additionalFeedback";

export interface AnswerOption {
  value: string;
  label: string;
  score: number;
  sentiment: Sentiment;
  reaction: string;
}

export interface RatingQuestion {
  id: RatingQuestionId;
  shortLabel: string;
  prompt: string;
  helperText: string;
  options: AnswerOption[];
}

export const RATING_QUESTIONS: RatingQuestion[] = [
  {
    id: "foodExperience",
    shortLabel: "Food",
    prompt: "First things first... how did you like our food?",
    helperText: "Tap the option that matches your bite!",
    options: [
      {
        value: "absolutely_delicious",
        label: "Absolutely delicious!",
        score: 5,
        sentiment: "positive",
        reaction: "Yay! That makes our day!",
      },
      {
        value: "really_good",
        label: "Really good!",
        score: 4,
        sentiment: "positive",
        reaction: "Woohoo! So glad you enjoyed it!",
      },
      {
        value: "okay",
        label: "It was okay.",
        score: 3,
        sentiment: "average",
        reaction: "Hmm, we think we can do better than that!",
      },
      {
        value: "could_be_better",
        label: "Could be better.",
        score: 2,
        sentiment: "negative",
        reaction: "Oh no! That's not the experience we wanted you to have.",
      },
      {
        value: "not_satisfied",
        label: "Not satisfied.",
        score: 1,
        sentiment: "negative",
        reaction: "We're really sorry to hear that. Please tell us more.",
      },
    ],
  },
  {
    id: "foodQuality",
    shortLabel: "Quality",
    prompt: "How would you rate the quality of our food?",
    helperText: "Freshness, taste, crust & toppings.",
    options: [
      {
        value: "excellent",
        label: "Excellent.",
        score: 5,
        sentiment: "positive",
        reaction: "Our oven team is doing a happy dance right now!",
      },
      {
        value: "good",
        label: "Good.",
        score: 4,
        sentiment: "positive",
        reaction: "Lovely! We'll keep making every slice fresh.",
      },
      {
        value: "average",
        label: "Average.",
        score: 3,
        sentiment: "average",
        reaction: "Got it — we want every pizza to be truly great!",
      },
      {
        value: "below_expectations",
        label: "Below expectations.",
        score: 2,
        sentiment: "negative",
        reaction: "Oh no, we expect much better from our kitchen too.",
      },
      {
        value: "poor",
        label: "Poor.",
        score: 1,
        sentiment: "negative",
        reaction: "I'm genuinely sorry about that. We'll alert our team right away.",
      },
    ],
  },
  {
    id: "serviceExperience",
    shortLabel: "Service",
    prompt: "How was the service from our team?",
    helperText: "Ordering, care & table check-ins.",
    options: [
      {
        value: "super_friendly",
        label: "Super friendly and helpful!",
        score: 5,
        sentiment: "positive",
        reaction: "Aww, our team will love hearing that!",
      },
      {
        value: "good_service",
        label: "Good service.",
        score: 4,
        sentiment: "positive",
        reaction: "Nice! Happy we looked after your table well.",
      },
      {
        value: "average",
        label: "Average.",
        score: 3,
        sentiment: "average",
        reaction: "Thanks for being honest — we can definitely polish this.",
      },
      {
        value: "a_little_slow",
        label: "A little slow.",
        score: 2,
        sentiment: "negative",
        reaction: "Sorry for keeping you waiting — thank you for telling us.",
      },
      {
        value: "not_satisfactory",
        label: "Not satisfactory.",
        score: 1,
        sentiment: "negative",
        reaction: "That's not okay, and we're truly sorry. We'll look into this.",
      },
    ],
  },
  {
    id: "staffBehaviour",
    shortLabel: "Staff",
    prompt: "How did our staff treat you?",
    helperText: "Warmth, politeness & attention.",
    options: [
      {
        value: "extremely_polite",
        label: "Extremely polite and welcoming.",
        score: 5,
        sentiment: "positive",
        reaction: "That warms our hearts! Passing along the big smile!",
      },
      {
        value: "friendly",
        label: "Friendly.",
        score: 4,
        sentiment: "positive",
        reaction: "Wonderful! A warm smile goes best with warm cheese.",
      },
      {
        value: "average",
        label: "Average.",
        score: 3,
        sentiment: "average",
        reaction: "Noted! We always aim to make guests feel extra welcome.",
      },
      {
        value: "could_improve",
        label: "Could improve.",
        score: 2,
        sentiment: "negative",
        reaction: "Thank you for flagging that — we'll share this with the team.",
      },
      {
        value: "not_happy",
        label: "Not happy with the experience.",
        score: 1,
        sentiment: "negative",
        reaction: "We're genuinely sorry you felt that way. You deserve better.",
      },
    ],
  },
  {
    id: "waitingTime",
    shortLabel: "Wait Time",
    prompt: "How was your waiting time?",
    helperText: "From placing your order to hot pizza arriving.",
    options: [
      {
        value: "very_quick",
        label: "Very quick!",
        score: 5,
        sentiment: "positive",
        reaction: "Hot and fresh straight to your table!",
      },
      {
        value: "reasonable",
        label: "Reasonable.",
        score: 4,
        sentiment: "positive",
        reaction: "Great — good things bake at just the right pace!",
      },
      {
        value: "longer_than_expected",
        label: "A little longer than expected.",
        score: 2,
        sentiment: "average",
        reaction: "Hmm, nobody likes waiting hungry! We'll keep working on speed.",
      },
      {
        value: "too_slow",
        label: "Too slow.",
        score: 1,
        sentiment: "negative",
        reaction: "I'm sorry for the long wait. That shouldn't happen.",
      },
    ],
  },
  {
    id: "ambience",
    shortLabel: "Ambience",
    prompt: "How did you like the atmosphere at Pizza Zone?",
    helperText: "Cleanliness, comfort, lighting & vibe.",
    options: [
      {
        value: "loved_the_vibe",
        label: "Loved the vibe!",
        score: 5,
        sentiment: "positive",
        reaction: "Yay! We love creating a cozy spot to hang out!",
      },
      {
        value: "really_nice",
        label: "Really nice.",
        score: 4,
        sentiment: "positive",
        reaction: "Glad you felt comfy and relaxed here!",
      },
      {
        value: "average",
        label: "Average.",
        score: 3,
        sentiment: "average",
        reaction: "Thanks! Let us know what vibe tweaks would make it cozier.",
      },
      {
        value: "could_be_improved",
        label: "Could be improved.",
        score: 2,
        sentiment: "negative",
        reaction: "Appreciate the honesty — we'll take a close look at the dining space.",
      },
    ],
  },
  {
    id: "valueForMoney",
    shortLabel: "Value",
    prompt: "Did you feel the experience was worth what you paid?",
    helperText: "Portions, taste & overall dining joy.",
    options: [
      {
        value: "absolutely",
        label: "Absolutely!",
        score: 5,
        sentiment: "positive",
        reaction: "That's music to our ears! Thank you so much!",
      },
      {
        value: "yes_mostly",
        label: "Yes, mostly.",
        score: 4,
        sentiment: "positive",
        reaction: "Good to know — we always want every bite to feel worthwhile.",
      },
      {
        value: "average",
        label: "Average.",
        score: 3,
        sentiment: "average",
        reaction: "Fair enough! We'd love to give you even more to smile about.",
      },
      {
        value: "not_really",
        label: "Not really.",
        score: 1,
        sentiment: "negative",
        reaction: "I'm sorry it didn't feel worth it. Thank you for telling us plainly.",
      },
    ],
  },
];

export const ADDITIONAL_FEEDBACK_PROMPT = "Anything else you'd like us to know?";
export const ADDITIONAL_FEEDBACK_PLACEHOLDER = "Tell us what we can make better...";

export const SUGGESTION_CHIPS = [
  "Improve food quality.",
  "Faster service.",
  "Better staff attention.",
  "Improve cleanliness.",
  "Improve ambience.",
  "More menu options.",
  "Better value for money.",
  "Everything was great!",
] as const;

export type SuggestionChip = (typeof SUGGESTION_CHIPS)[number];

export const TOTAL_QUESTIONS = RATING_QUESTIONS.length + 1; // 8 questions total

export type RatingAnswers = Record<RatingQuestionId, string>;

export interface FeedbackSubmissionPayload {
  answers: RatingAnswers;
  comments: string;
  suggestions: string[];
  submissionId: string;
}

export interface FeedbackClassificationResult {
  classification: Sentiment;
  averageScore: number;
  negativeCount: number;
  negativeAreas: string[];
  optionLabels: Record<RatingQuestionId, string>;
  optionScores: Record<RatingQuestionId, number>;
}

export function getQuestionById(id: RatingQuestionId): RatingQuestion {
  const found = RATING_QUESTIONS.find((q) => q.id === id);
  if (!found) {
    throw new Error(`Unknown question id: ${id}`);
  }
  return found;
}

export function getOptionForAnswer(
  questionId: RatingQuestionId,
  value: string,
): AnswerOption | undefined {
  return getQuestionById(questionId).options.find((opt) => opt.value === value);
}

export function moodFromSentiment(sentiment: Sentiment): ChefMood {
  if (sentiment === "positive") return "excited";
  if (sentiment === "negative") return "concerned";
  return "thinking";
}

export function classifyFeedback(answers: RatingAnswers): FeedbackClassificationResult {
  let totalScore = 0;
  let negativeCount = 0;
  let averageCount = 0;
  const negativeAreas: string[] = [];

  const optionLabels = {} as Record<RatingQuestionId, string>;
  const optionScores = {} as Record<RatingQuestionId, number>;

  for (const question of RATING_QUESTIONS) {
    const selectedValue = answers[question.id];
    const opt = question.options.find((o) => o.value === selectedValue);
    if (!opt) {
      throw new Error(`Invalid option "${selectedValue}" for question "${question.id}"`);
    }

    optionLabels[question.id] = opt.label;
    optionScores[question.id] = opt.score;
    totalScore += opt.score;

    if (opt.sentiment === "negative") {
      negativeCount += 1;
      negativeAreas.push(question.shortLabel);
    } else if (opt.sentiment === "average") {
      averageCount += 1;
    }
  }

  const averageScore = Math.round((totalScore / RATING_QUESTIONS.length) * 100) / 100;

  let classification: Sentiment;
  if (negativeCount >= 1 || averageScore < 3.0) {
    classification = "negative";
  } else if (averageScore >= 4.0 && averageCount <= 2) {
    classification = "positive";
  } else {
    classification = "average";
  }

  return {
    classification,
    averageScore,
    negativeCount,
    negativeAreas,
    optionLabels,
    optionScores,
  };
}
