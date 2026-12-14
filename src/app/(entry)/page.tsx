import { DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE } from "@/i18n/config";

/**
 * Entry page and PWA start URL. It is static, so CloudFront serves it without
 * a Lambda, and it moves to the saved language or the browser language.
 * The proxy does the same for other paths without a language prefix.
 */
const script = `(() => {
  const locales = ${JSON.stringify(LOCALES)};
  const saved = document.cookie.split("; ").find((c) => c.startsWith("${LOCALE_COOKIE}="))?.slice(${LOCALE_COOKIE.length + 1});
  const browser = (navigator.languages || [navigator.language]).map((l) => l.toLowerCase().split("-")[0]);
  const locale = [saved, ...browser].find((l) => locales.includes(l)) || "${DEFAULT_LOCALE}";
  location.replace("/" + locale + location.search);
})();`;

export default function EntryPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <noscript>
        <a href={`/${DEFAULT_LOCALE}`}>Mpempe</a>
      </noscript>
    </>
  );
}
