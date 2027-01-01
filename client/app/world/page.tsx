import type { Metadata } from "next";
import World from "@/components/world/World";

export const metadata: Metadata = {
  title: "The 3D world | Vinayak Potdar",
  description: "Walk across a mirror sea and watch Vinayak Potdar's projects rise out of the water.",
};

export default function WorldPage() {
  return (
    <main>
      <World />
    </main>
  );
}
