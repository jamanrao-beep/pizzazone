import { FeedbackExperience } from "@/components/FeedbackExperience";

const PUBLIC_GOOGLE_REVIEW_URL =
  process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL?.trim() || null;

export default function HomePage() {
  return (
    <FeedbackExperience
      restaurantName="Pizza Zone, Begumpet"
      googleReviewUrl={PUBLIC_GOOGLE_REVIEW_URL}
      table={{ verified: false, label: null, section: null }}
      invalidQrNotice={false}
      frontendOnly
    />
  );
}
