import { notFound } from "next/navigation";
import { GuideViewer } from "@/components/GuideViewer";
import { findGuideBySlug, findGuidePlaces } from "@/queries/places";

export const dynamic = "force-dynamic";

const SEEDED_GUIDE_SLUG = "copenhagen-a-weekend-by-the-water";

export default async function HomePage() {
  const [guide, places] = await Promise.all([
    findGuideBySlug(SEEDED_GUIDE_SLUG),
    findGuidePlaces(SEEDED_GUIDE_SLUG),
  ]);

  if (!guide) {
    notFound();
  }

  return <GuideViewer guide={guide} places={places} />;
}
