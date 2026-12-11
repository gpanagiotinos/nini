"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "@/i18n/client";

/** Shown when a signed-in screen fails. The bottom navigation stays usable. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { m, href } = useI18n();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center py-16 text-center">
      <h1 className="text-xl font-bold">{m.errorPage.title}</h1>
      <p className="mt-2 mb-6 text-muted">{m.errorPage.text}</p>
      <div className="flex gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          {m.errorPage.retry}
        </button>
        <Link href={href("/")} className="btn btn-secondary">
          {m.errorPage.home}
        </Link>
      </div>
    </div>
  );
}
