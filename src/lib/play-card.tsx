import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const CARD_SIZE = { width: 1200, height: 630 };

/** Share image for Merge or not. Without a score it is the card for the game itself. */
export function playCard(total: number, score?: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0a0a0a",
          color: "#fafafa",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, fontWeight: 700 }}>
          <div style={{ display: "flex" }}>Merge or not?</div>
          <div style={{ display: "flex", color: "#a3a3a3" }}>{SITE.name}</div>
        </div>
        <div style={{ display: "flex", fontSize: score === undefined ? 100 : 200, fontWeight: 800, lineHeight: 1.05, letterSpacing: -4 }}>
          {score === undefined ? "AI wrote ten patches. Five are broken." : `${score} of ${total}`}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          {score !== undefined && (
            <div style={{ display: "flex", gap: 10 }}>
              {Array.from({ length: total }, (_, i) => (
                <div key={i} style={{ flex: 1, height: 20, borderRadius: 10, background: i < score ? "#21c45d" : "#333333" }} />
              ))}
            </div>
          )}
          <div style={{ display: "flex", fontSize: 34, color: "#a3a3a3" }}>
            {score === undefined ? "Can you tell which?" : "Ten real AI patches, five broken. Can you beat it?"}
          </div>
        </div>
      </div>
    ),
    CARD_SIZE
  );
}
