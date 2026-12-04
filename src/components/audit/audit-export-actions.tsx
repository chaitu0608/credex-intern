"use client";

import { useState } from "react";
import { Check, ClipboardCopy, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildAuditCsv } from "@/lib/audit-csv-export";
import type { ToolRecommendation } from "@/types";

interface AuditExportActionsProps {
  auditId: string;
  recommendations: ToolRecommendation[];
  summary: string;
}

const btnClass = "h-8 shrink-0 gap-1.5 font-mono text-xs";

export default function AuditExportActions({
  auditId,
  recommendations,
  summary,
}: AuditExportActionsProps) {
  const [copied, setCopied] = useState(false);

  const downloadCsv = () => {
    const blob = new Blob([buildAuditCsv(recommendations)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendsense-audit-${auditId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — ignore */
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={downloadCsv}
        className={btnClass}
        aria-label="Download recommendations as CSV"
      >
        <FileSpreadsheet className="h-3.5 w-3.5" />
        CSV
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void copySummary()}
        className={btnClass}
        aria-label="Copy audit summary to clipboard"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" />
        ) : (
          <ClipboardCopy className="h-3.5 w-3.5" />
        )}
        {copied ? "Copied" : "Copy summary"}
      </Button>
    </>
  );
}
