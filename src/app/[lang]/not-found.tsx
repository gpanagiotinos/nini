import Link from "next/link";
import { getLocale, getMessages } from "@/i18n/server";

export default async function NotFound() {
  const [locale, m] = await Promise.all([getLocale(), getMessages()]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-4 text-center">
      <h1 className="text-xl font-bold">{m.errorPage.notFoundTitle}</h1>
      <p className="mt-2 mb-6 text-muted">{m.errorPage.notFoundText}</p>
      <Link href={`/${locale}`} className="btn btn-primary">
        {m.errorPage.home}
      </Link>
    </main>
  );
}
