import { notFound } from "next/navigation";
import { GuideViewer } from "@/components/GuideViewer";
import { createSignedPhotoUrl } from "@/lib/photo-urls";
import { findGuideBySlug, findGuidePlaces } from "@/queries/places";
import type { GuidePlace, GuideSummary } from "@/types/place";

export const dynamic = "force-dynamic";

const SEEDED_GUIDE_SLUG = "copenhagen-a-weekend-by-the-water";

export default async function HomePage() {
  const [guideRecord, placeRecords] = await Promise.all([
    findGuideBySlug(SEEDED_GUIDE_SLUG),
    findGuidePlaces(SEEDED_GUIDE_SLUG),
  ]);

  if (!guideRecord) {
    notFound();
  }

  const coverPhoto = guideRecord.coverPhotoId
    ? {
        id: guideRecord.coverPhotoId,
        ...createSignedPhotoUrl(guideRecord.coverPhotoId),
      }
    : null;

  const guide: GuideSummary = {
    id: guideRecord.id,
    title: guideRecord.title,
    description: guideRecord.description,
    slug: guideRecord.slug,
    coverPhoto,
    isPublic: guideRecord.isPublic,
  };

  const places: GuidePlace[] = placeRecords.map((place) => ({
    ...place,
    photos: place.photos.map((photo) => ({
      ...photo,
      ...createSignedPhotoUrl(photo.id),
    })),
  }));

  return <GuideViewer guide={guide} places={places} />;
}
