"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getActionLocale } from "@/i18n/server";
import type { FormState } from "./form-state";

/*
 * Sign-in with a one-time code by email. Accounts are by invitation: the
 * Supabase project is shared with other apps and has sign-ups disabled, so
 * the code is only sent to existing accounts (shouldCreateUser is false).
 * The answer is the same whether or not the account exists, so the form
 * does not reveal which addresses have an account.
 */

const email = z.email("invalidEmail");

function isRateLimited(error: { status?: number; code?: string } | null): boolean {
  return error?.status === 429 || error?.code === "over_email_send_rate_limit";
}

export async function requestCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { error: "invalidEmail" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: false },
  });
  if (isRateLimited(error)) return { error: "tooManyRequests" };
  return { message: "codeSent", email: parsed.data };
}

const verifySchema = z.object({
  email,
  code: z.string().regex(/^\d{6,10}$/, "invalidCode"),
  next: z.string().optional(),
});

/** Only local paths, so a crafted login link cannot send the user to another site. */
function safeNext(next: string | undefined, locale: string): string {
  return next && next.startsWith(`/${locale}/`) && !next.startsWith("//") ? next : `/${locale}`;
}

export async function verifyCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = verifySchema.safeParse({
    email: String(formData.get("email") ?? ""),
    code: String(formData.get("code") ?? "").replace(/\s/g, ""),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { error: "invalidCode", email: String(formData.get("email") ?? "") };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error) return { error: isRateLimited(error) ? "tooManyRequests" : "invalidCode", email: parsed.data.email };

  const locale = await getActionLocale();
  redirect(safeNext(parsed.data.next, locale));
}
