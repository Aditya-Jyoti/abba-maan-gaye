import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { findJourney } from "@/lib/journeys";
import { site } from "@/lib/site";

// As on state pages: the title depends on the URL and the layout draws the map.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/journeys/[slug]">): Promise<Metadata> {
  const journey = findJourney((await params).slug);
  return { title: journey ? `${journey.title} by train | ${site.name}` : site.name };
}

export default function JourneyPage({ params }: PageProps<"/journeys/[slug]">) {
  return (
    <Suspense>
      <CheckJourney params={params} />
    </Suspense>
  );
}

async function CheckJourney({ params }: { params: PageProps<"/journeys/[slug]">["params"] }) {
  if (!findJourney((await params).slug)) notFound();
  return null;
}
