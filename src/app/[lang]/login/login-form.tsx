"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { requestCode, verifyCode } from "@/app/actions/auth";
import type { FormState } from "@/app/actions/form-state";
import { FormMessage, Label, SubmitButton } from "@/components/form-bits";
import { useI18n } from "@/i18n/client";

/**
 * Two steps: the email address, then the code from the email. Accounts are
 * created by invitation, so there is no sign-up.
 */
export function LoginForm() {
  const { m } = useI18n();
  const next = useSearchParams().get("next") ?? "";
  const [step, setStep] = useState<"email" | "code">("email");
  const [requestState, request] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await requestCode(prev, formData);
    if (result?.email && !result.error) setStep("code");
    return result;
  }, undefined);
  const [verifyState, verify] = useActionState(verifyCode, undefined);
  const email = requestState?.email;
  const showCode = step === "code" && Boolean(email);

  return (
    <div className="card p-5">
      {showCode ? (
        <form action={verify} className="space-y-4">
          <p className="text-sm">{m.auth.codeSentTo(email!)}</p>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <div>
            <Label htmlFor="code">{m.auth.code}</Label>
            <input
              id="code"
              name="code"
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,12}"
              maxLength={12}
              className="field text-center text-2xl tracking-[0.3em]"
            />
          </div>
          <FormMessage state={verifyState?.error ? verifyState : undefined} />
          <SubmitButton pendingLabel={m.common.pleaseWait}>{m.auth.signIn}</SubmitButton>
          <button
            type="button"
            onClick={() => setStep("email")}
            className="w-full text-center text-sm font-medium text-accent underline"
          >
            {m.auth.otherEmail}
          </button>
        </form>
      ) : (
        <form action={request} className="space-y-4">
          <div>
            <Label htmlFor="email">{m.auth.email}</Label>
            <input id="email" name="email" type="email" required autoComplete="email" className="field" />
          </div>
          <FormMessage state={requestState?.error ? requestState : undefined} />
          <SubmitButton pendingLabel={m.common.pleaseWait}>{m.auth.sendCode}</SubmitButton>
        </form>
      )}
      <p className="mt-4 text-center text-xs text-muted">{m.auth.inviteOnly}</p>
      <LanguageLinks />
    </div>
  );
}

/** Switches the language before sign-in. The search string keeps the ?next= target. */
function LanguageLinks() {
  const { m, locale } = useI18n();
  const params = useSearchParams().toString();
  const other = locale === "en" ? "el" : "en";
  return (
    <p className="mt-4 text-center text-sm text-muted">
      <a href={`/${other}/login${params ? `?${params}` : ""}`} lang={other} className="underline">
        {m.languages[other]}
      </a>
    </p>
  );
}
