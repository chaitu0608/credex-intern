import { CARD_SIZE, playCard } from "@/lib/play-card";
import { ROUNDS } from "@/lib/rounds";

export const size = CARD_SIZE;
export const contentType = "image/png";
export const alt = "Merge or not? AI wrote ten patches. Five are broken.";

export default function Image() {
  return playCard(ROUNDS.length);
}
