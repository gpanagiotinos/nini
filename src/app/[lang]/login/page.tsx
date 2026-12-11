import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { RedirectIfSignedIn } from "@/components/signed-in";
import { getMessages } from "@/i18n/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const m = await getMessages();
  return (
    <AuthShell title={m.auth.appName} subtitle={m.auth.tagline}>
      <RedirectIfSignedIn />
      {/* The form reads ?next= from the URL, which is only known in the browser. */}
      <Suspense fallback={<div className="card h-56" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
