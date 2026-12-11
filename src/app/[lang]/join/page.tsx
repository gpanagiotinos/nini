import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { JoinForm } from "./join-form";

/** Target of the invite link: /join?code=... */
export default async function JoinPage() {
  const m = await getMessages();
  return (
    <AuthShell title={m.join.title} subtitle={m.join.intro}>
      <Suspense fallback={<div className="card h-40" />}>
        <JoinForm />
      </Suspense>
    </AuthShell>
  );
}
