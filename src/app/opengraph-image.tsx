import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = SITE.title;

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
          background: "#0a0a0a",
          color: "#fafafa",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 36, fontWeight: 700 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {["#fafafa", "#fafafa", "#21c45d"].map((color, i) => (
              <div key={i} style={{ width: 14, height: 38, borderRadius: 4, background: color }} />
            ))}
          </div>
          {SITE.name}
        </div>
        <div style={{ display: "flex", fontSize: 112, fontWeight: 800, lineHeight: 1.05, letterSpacing: -4 }}>
          Your AI says it&apos;s done. Check.
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#a3a3a3" }}>
          Tests your coding agent never saw. Free for Claude Code.
        </div>
      </div>
    ),
    size
  );
}
