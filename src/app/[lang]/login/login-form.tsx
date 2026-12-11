"use client";

import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { z } from "zod";
import type { FormState } from "@/app/actions/form-state";
import { FormMessage, Label } from "@/components/form-bits";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/client";

/*
 * Sign-in with a one-time code by email, in two steps: the email address,
 * then the code from the email.
 *
 * Both calls go from the browser straight to Supabase Auth, so Supabase's
 * rate limits per IP address apply to each visitor. Through a Server Action
 * every visitor would share the limits of the server's address.
 *
 * Accounts are by invitation. The Supabase project is shared with other apps
 * and has sign-ups disabled, so the code is only sent to existing accounts
 * (shouldCreateUser is false). The form shows the same answer whether or not
 * the account exists.
 */

const emailSchema = z.email();

function isRateLimited(error: { status?: number; code?: string } | null): boolean {
  return error?.status === 429 || error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit";
}

/** Only paths of this app in the current language, so a crafted login link cannot send the user to another site. */
function safeNext(next: string | null, locale: string): string {
  return next && next.startsWith(`/${locale}/`) && !next.startsWith("//") && !next.includes("\\") ? next : `/${locale}`;
}

export function LoginForm() {
  const { m, locale } = useI18n();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState<string | null>(null);
  const [state, setState] = useState<FormState>(undefined);
  const [pending, startTransition] = useTransition();

  const requestCode = (formData: FormData) =>
    startTransition(async () => {
      const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
      if (!parsed.success) return setState({ error: "invalidEmail" });
      const { error } = await supabaseBrowser().auth.signInWithOtp({
        email: parsed.data,
        options: { shouldCreateUser: false },
      });
      if (isRateLimited(error)) return setState({ error: "tooManyRequests" });
      setState(undefined);
      setEmail(parsed.data);
    });

  const verifyCode = (formData: FormData) =>
    startTransition(async () => {
      const code = String(formData.get("code") ?? "").replace(/\s/g, "");
      if (!email || !/^\d{6,10}$/.test(code)) return setState({ error: "invalidCode" });
      const { error } = await supabaseBrowser().auth.verifyOtp({ email, token: code, type: "email" });
      if (error) return setState({ error: isRateLimited(error) ? "tooManyRequests" : "invalidCode" });
      // A full page load, so every screen starts with the new session.
      window.location.assign(safeNext(next, locale));
    });

  return (
    <div className="card p-5">
      {email ? (
        <form action={verifyCode} className="space-y-4">
          <p className="text-sm">{m.auth.codeSentTo(email)}</p>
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
          <FormMessage state={state} />
          <button type="submit" disabled={pending} className="btn btn-primary w-full">
            {pending ? m.common.pleaseWait : m.auth.signIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(null);
              setState(undefined);
            }}
            className="w-full text-center text-sm font-medium text-accent underline"
          >
            {m.auth.otherEmail}
          </button>
        </form>
      ) : (
        <form action={requestCode} className="space-y-4">
          <div>
            <Label htmlFor="email">{m.auth.email}</Label>
            <input id="email" name="email" type="email" required autoComplete="email" className="field" />
          </div>
          <FormMessage state={state} />
          <button type="submit" disabled={pending} className="btn btn-primary w-full">
            {pending ? m.common.pleaseWait : m.auth.sendCode}
          </button>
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
