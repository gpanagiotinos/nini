"use client";

import { useEffect, useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";

/**
 * A button for destructive actions. The first tap arms it, the second tap
 * within 4 seconds runs the action.
 */
export function ConfirmButton({
  onConfirm,
  label,
  confirmLabel,
  className = "btn w-full border border-danger text-danger",
}: {
  onConfirm: () => Promise<void>;
  label: string;
  confirmLabel?: string;
  className?: string;
}) {
  const { m } = useI18n();
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => (armed ? startTransition(onConfirm) : setArmed(true))}
      className={`${className} ${armed ? "bg-danger !text-white" : ""}`}
    >
      {pending ? m.common.working : armed ? (confirmLabel ?? m.common.tapAgain) : label}
    </button>
  );
}
