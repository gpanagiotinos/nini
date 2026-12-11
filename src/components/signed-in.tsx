"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Skeleton } from "./skeleton";

/**
 * Shows its children only when the browser has a session, and sends signed-out
 * visitors to the login page. This is a convenience for the user: row level
 * security is what keeps the data private, so a visitor without a session
 * would only see empty screens.
 */
export function SignedIn({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { href } = useI18n();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const auth = supabaseBrowser().auth;
    let current = true;
    auth.getSession().then(({ data }) => {
      if (!current) return;
      if (data.session) setSignedIn(true);
      else router.replace(href("/login"));
    });
    // A sign-out in another tab ends this session too. The reload clears the data in memory.
    const { data: listener } = auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.replace(href("/login"));
    });
    return () => {
      current = false;
      listener.subscription.unsubscribe();
    };
    // href only depends on the locale, which never changes within a page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  return signedIn ? children : <Skeleton blocks={3} />;
}

/** Signs out in the browser and reloads on the login page, so no data of this user stays in memory. */
export async function signOutAndReload(loginHref: string) {
  await supabaseBrowser().auth.signOut();
  window.location.replace(loginHref);
}

/** On the login page: sends users who are already signed in to the list. */
export function RedirectIfSignedIn() {
  const router = useRouter();
  const { href } = useI18n();
  useEffect(() => {
    let current = true;
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => {
        if (current && data.session) router.replace(href("/"));
      });
    return () => {
      current = false;
    };
    // href only depends on the locale, which never changes within a page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);
  return null;
}
