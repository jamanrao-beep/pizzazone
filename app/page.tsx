import { FeedbackExperience } from "@/components/FeedbackExperience";

const PUBLIC_GOOGLE_REVIEW_URL =
  process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL?.trim() || null;

export default function HomePage() {
  return (
    <>
      <link rel="preload" as="image" href="/mascot/chef-welcome.jpg" fetchPriority="high" />
      <link rel="preload" as="image" href="/mascot/pizza-prep-poster.jpg" fetchPriority="high" />
      <link rel="preload" as="image" href="/mascot/pizza-toss.jpg" />
      <link
        rel="preload"
        as="video"
        href="/mascot/pizza-prep-intro.mp4"
        type="video/mp4"
      />
      <FeedbackExperience
        restaurantName="Pizza Zone, Begumpet"
        googleReviewUrl={PUBLIC_GOOGLE_REVIEW_URL}
        table={{ verified: false, label: null, section: null }}
        invalidQrNotice={false}
        frontendOnly
      />
    </>
  );
}
