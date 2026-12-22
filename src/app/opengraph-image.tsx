import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = SITE.title;

const INK = "#13161f";
const YELLOW = "#ffe13d";

export default function Image() {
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
          background: "#f9fafb",
          color: INK,
        }}
      >
        <div style={{ display: "flex", fontSize: 36, fontWeight: 700 }}>{SITE.name}</div>
        <div style={{ display: "flex", flexWrap: "wrap", fontSize: 92, fontWeight: 800, lineHeight: 1.1, letterSpacing: -3 }}>
          <span>Hire the agent that passes tests it has</span>
          <span style={{ background: YELLOW, padding: "0 16px", marginLeft: 20 }}>never seen</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {Array.from({ length: 40 }, (_, i) => (
            <div key={i} style={{ width: 20, height: 44, background: i < 31 ? INK : "transparent", border: `2px solid ${INK}` }} />
          ))}
        </div>
      </div>
    ),
    size
  );
}
