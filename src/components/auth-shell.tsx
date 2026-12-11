/** Centered layout of the sign-in and join pages. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="mx-auto mb-4 size-16" />
      <h1 className="text-center text-2xl font-bold">{title}</h1>
      <p className="mt-1 mb-8 text-center text-muted">{subtitle}</p>
      {children}
    </main>
  );
}
