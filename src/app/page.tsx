import { GuideMap } from "@/components/GuideMap";
import { findGuidePlaces } from "@/queries/places";

export const dynamic = "force-dynamic";

const SEEDED_GUIDE_SLUG = "copenhagen-a-weekend-by-the-water";

export default async function HomePage() {
  const places = await findGuidePlaces(SEEDED_GUIDE_SLUG);

  return (
    <main style={{ width: "100%", height: "100dvh" }}>
      <GuideMap places={places} />
    </main>
  );
}
