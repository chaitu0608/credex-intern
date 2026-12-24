import type { Metadata } from "next";
import { PlayPage } from "@/components/play/play-page";
import { buildOpenGraph, buildTwitterCard } from "@/lib/og-metadata";
import { ROUNDS } from "@/lib/rounds";

interface Props {
  params: Promise<{ score: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: ROUNDS.length + 1 }, (_, score) => ({ score: String(score) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { score } = await params;
  const title = `${score} of ${ROUNDS.length} on Merge or not?`;
  const description = "Ten real patches written by an AI agent. Five are broken. Can you tell which?";
  const imagePath = `/play/${score}/opengraph-image`;
  return {
    title,
    description,
    openGraph: buildOpenGraph({ title, description, path: `/play/${score}`, imagePath }),
    twitter: buildTwitterCard(title, description, imagePath),
    robots: { index: false },
  };
}

export default async function SharedScorePage({ params }: Props) {
  const { score } = await params;
  return (
    <PlayPage
      title={`They got ${score} of ${ROUNDS.length}. Can you beat it?`}
      lede="Ten real patches written by an AI agent. Five are broken. Decide what you would merge."
    />
  );
}
