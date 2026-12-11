import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { notFound } from "next/navigation";
import { LOCALES, isLocale } from "@/i18n/config";
import { I18nProvider } from "@/i18n/client";
import { messagesFor } from "@/i18n/messages";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const m = messagesFor(isLocale(lang) ? lang : "en");
  return {
    title: m.meta.title,
    description: m.meta.description,
    // The icon and manifest files live in the app root, outside this layout, so they are linked here.
    icons: { icon: "/icon.svg", apple: "/apple-icon" },
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: m.meta.title, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf6f2" },
    { media: "(prefers-color-scheme: dark)", color: "#16120f" },
  ],
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html lang={lang} className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <I18nProvider locale={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
