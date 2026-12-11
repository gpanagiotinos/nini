/**
 * Root layout of the entry page "/", which only picks the language. It is a
 * separate root layout because every other page sits below /[lang].
 */
export default function EntryLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
