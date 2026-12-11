"use client";

import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions/form-state";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/messages";

export function SubmitButton({
  children,
  pendingLabel,
  className = "btn btn-primary w-full",
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const { m } = useI18n();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? (pendingLabel ?? m.common.saving) : children}
    </button>
  );
}

/** Shows the error or notice of a Server Action in the user's language. */
export function FormMessage({ state }: { state: FormState }) {
  const { m } = useI18n();
  if (!state) return null;
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {errorText(m, state.error)}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="text-sm text-accent">
        {m.notices[state.message]}
      </p>
    );
  }
  return null;
}

export function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-muted">
      {children}
    </label>
  );
}
