import { CARD_SIZE, playCard } from "@/lib/play-card";
import { ROUNDS } from "@/lib/rounds";

export const size = CARD_SIZE;
export const contentType = "image/png";
export const alt = "A score on Merge or not?";

export default async function Image({ params }: { params: Promise<{ score: string }> }) {
  const { score } = await params;
  return playCard(ROUNDS.length, Number(score));
}
