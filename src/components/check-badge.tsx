"use client";

import type { CheckResult } from "@/lib/checks";
import { useI18n } from "@/i18n/client";

const STYLES: Record<CheckResult, { mark: string; className: string }> = {
  pass: { mark: "✓", className: "bg-ok-soft text-ok" },
  fail: { mark: "✕", className: "bg-danger-soft text-danger" },
  warn: { mark: "!", className: "bg-warn-soft text-warn" },
  unknown: { mark: "?", className: "bg-surface-2 text-muted" },
  setup: { mark: "?", className: "bg-surface-2 text-muted" },
};

/** A small round mark for a check result, with the result as its accessible name. */
export function CheckMark({ result }: { result: CheckResult }) {
  const { m } = useI18n();
  const style = STYLES[result];
  return (
    <span
      role="img"
      aria-label={m.checks.results[result]}
      title={m.checks.results[result]}
      className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${style.className}`}
    >
      {style.mark}
    </span>
  );
}
