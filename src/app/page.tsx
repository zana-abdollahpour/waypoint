import { GuideMap } from "@/components/GuideMap";
import { SAMPLE_PLACES } from "@/data/sample-places";

export default function HomePage() {
  return (
    <main style={{ width: "100%", height: "100dvh" }}>
      <GuideMap places={SAMPLE_PLACES} />
    </main>
  );
}
