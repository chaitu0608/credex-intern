import { describe, expect, it } from "vitest";
import { buildAuditCsv, escapeCsvField } from "@/lib/audit-csv-export";
import type { ToolRecommendation } from "@/types";

const rec = (over: Partial<ToolRecommendation>): ToolRecommendation => ({
  tool: "cursor",
  toolName: "Cursor",
  currentPlan: "business",
  currentSpend: 40,
  recommendedAction: "Downgrade to Cursor Pro",
  recommendationType: "downgrade",
  savings: 20,
  annualSavings: 240,
  reason: "Solo user",
  ...over,
});

describe("audit-csv-export", () => {
  it("quotes fields containing commas, quotes or newlines", () => {
    expect(escapeCsvField('a, "b"')).toBe('"a, ""b"""');
    expect(escapeCsvField("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(escapeCsvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
  });

  it("writes a header, one row per tool, and a total row", () => {
    const csv = buildAuditCsv([rec({}), rec({ toolName: "Claude", savings: 80, annualSavings: 960 })]);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatch(/^Tool,Current plan/);
    expect(lines[3]).toMatch(/^TOTAL,.*,100,1200,/);
  });
});
