import type { Metadata } from "next";
import { PlayPage } from "@/components/play/play-page";
import { buildOpenGraph, buildTwitterCard } from "@/lib/og-metadata";

const TITLE = "Merge or not?";
const LEDE = "Ten real patches written by an AI agent. Five are broken. Can you tell which?";
const IMAGE = "/play/opengraph-image";

export const metadata: Metadata = {
  title: TITLE,
  description: LEDE,
  openGraph: buildOpenGraph({ title: TITLE, description: LEDE, path: "/play", imagePath: IMAGE }),
  twitter: buildTwitterCard(TITLE, LEDE, IMAGE),
};

export default function Page() {
  return <PlayPage title={TITLE} lede={LEDE} />;
}
