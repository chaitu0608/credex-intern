import type { ToolRecommendation } from "@/types";

const HEADERS = [
  "Tool",
  "Current plan",
  "Current spend ($/mo)",
  "Recommended action",
  "Type",
  "Savings ($/mo)",
  "Savings ($/yr)",
  "Alternative tool",
  "Reason",
];

/** RFC 4180 field escaping; also neutralises spreadsheet formula injection. */
export function escapeCsvField(value: string | number | undefined): string {
  let s = value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildAuditCsv(recommendations: ToolRecommendation[]): string {
  const rows = recommendations.map((r) => [
    r.toolName,
    r.currentPlan,
    r.currentSpend,
    r.recommendedAction,
    r.recommendationType,
    r.savings,
    r.annualSavings,
    r.alternativeTool,
    r.reason,
  ]);
  const totalMonthly = recommendations.reduce((s, r) => s + r.savings, 0);
  const totalAnnual = recommendations.reduce((s, r) => s + r.annualSavings, 0);
  rows.push(["TOTAL", "", "", "", "", totalMonthly, totalAnnual, "", ""]);

  return [HEADERS, ...rows]
    .map((row) => row.map(escapeCsvField).join(","))
    .join("\r\n");
}
