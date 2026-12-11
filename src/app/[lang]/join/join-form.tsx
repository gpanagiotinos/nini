"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { joinList } from "@/app/actions/list";
import { Label, SubmitButton } from "@/components/form-bits";
import { withRevalidate } from "@/lib/data/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/client";

const CODE = /^[0-9a-f]{32}$/;

/**
 * Joins the list of an invite link. A visitor without a session signs in
 * first and returns here through ?next=.
 */
export function JoinForm() {
  const { m, href, locale } = useI18n();
  const router = useRouter();
  const raw = useSearchParams().get("code") ?? "";
  const code = CODE.test(raw) ? raw : null;
  const [signedIn, setSignedIn] = useState(false);
  const [state, action] = useActionState(
    withRevalidate(joinList, () => router.replace(href("/"))),
    undefined,
  );

  useEffect(() => {
    if (!code) return;
    let current = true;
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => {
        if (!current) return;
        if (data.session) setSignedIn(true);
        else router.replace(href(`/login?next=${encodeURIComponent(`/${locale}/join?code=${code}`)}`));
      });
    return () => {
      current = false;
    };
    // href and locale only depend on the locale, which never changes within a page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, router]);

  if (!code) return <p className="card p-5 text-center text-danger">{m.join.invalid}</p>;
  if (!signedIn) return <div className="card h-40 animate-pulse" />;

  return (
    <form action={action} className="card space-y-4 p-5">
      <input type="hidden" name="code" value={code} />
      <div>
        <Label htmlFor="displayName">{m.setup.yourName}</Label>
        <input id="displayName" name="displayName" maxLength={60} autoComplete="given-name" className="field" />
        <p className="mt-1 text-xs text-muted">{m.setup.yourNameHint}</p>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {m.join.invalid}
        </p>
      )}
      <SubmitButton pendingLabel={m.common.pleaseWait}>{m.join.join}</SubmitButton>
    </form>
  );
}
