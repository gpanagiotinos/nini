"use client";

import { useI18n } from "@/i18n/client";

/** Placeholder shown while a screen's data loads. */
export function Skeleton({ blocks = 3 }: { blocks?: number }) {
  const { m } = useI18n();
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label={m.common.loading}>
      <div className="h-7 w-2/3 rounded-lg bg-surface-2" />
      {Array.from({ length: blocks }, (_, i) => (
        <div key={i} className="h-28 rounded-2xl bg-surface-2" />
      ))}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-7 mb-3 flex items-center justify-between">
      <h2 className="text-lg font-semibold">{children}</h2>
      {action}
    </div>
  );
}
