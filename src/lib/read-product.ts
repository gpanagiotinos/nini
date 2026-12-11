import "server-only";
import { isCategory, isChecklistKey, type Category } from "./catalog";
import { readFromText, readFromUrl } from "./gemini";
import { fetchPage } from "./page/fetch";
import { parsePage, type PageData } from "./page/parse";
import { specsFromAi, type AiProduct, type Specs } from "./specs";
import type { Locale } from "@/i18n/config";

/**
 * Reads a product from a shop link in two steps:
 *
 * 1. The server downloads the page and reads the product data the shop
 *    publishes (name, image, brand, price). This costs nothing.
 * 2. When the AI is allowed, Gemini reads the specifications from the page
 *    text. When the shop blocked the download, Gemini opens the link itself.
 *
 * The shop's own data wins over the AI for name, price and image, because it
 * is structured and does not depend on how the AI reads the text.
 */

export type ProductRead = {
  status: "done" | "partial" | "failed";
  /** The link points to a private address, so nothing was downloaded. */
  blocked?: boolean;
  title?: string;
  brand?: string;
  image?: string;
  price?: number;
  currency?: string;
  shop?: string;
  category?: Category;
  checklistKey?: string;
  specs: Specs;
};

function hostName(link: string): string | undefined {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function text(value: string | null | undefined, max: number): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

export async function readProduct(link: string, opts: { locale: Locale; useAi: boolean }): Promise<ProductRead> {
  const fetched = await fetchPage(link);
  if (!fetched.ok && fetched.reason === "blocked") return { status: "failed", blocked: true, specs: {} };

  let page: PageData | null = null;
  let ai: AiProduct | null = null;

  if (fetched.ok) {
    page = parsePage(fetched.html, fetched.url);
    if (opts.useAi) {
      const { text: pageText, ...known } = page;
      ai = await readFromText({ url: fetched.url, text: pageText, known, locale: opts.locale });
    }
  } else if (opts.useAi) {
    ai = await readFromUrl({ url: link, locale: opts.locale });
  }

  const currency = page?.price !== undefined ? page.currency : text(ai?.currency, 3)?.toUpperCase();
  const result: ProductRead = {
    status: ai ? "done" : page?.title ? "partial" : "failed",
    title: text(page?.title, 200) ?? text(ai?.title, 200),
    brand: text(page?.brand, 100) ?? text(ai?.brand, 100),
    image: page?.image,
    price: page?.price ?? (ai?.price !== null && ai?.price !== undefined && ai.price >= 0 ? ai.price : undefined),
    currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : undefined,
    shop: page?.shop ?? hostName(link),
    category: isCategory(ai?.category) ? ai.category : undefined,
    checklistKey: isChecklistKey(ai?.checklistKey) ? ai.checklistKey : undefined,
    specs: ai ? specsFromAi(ai) : {},
  };
  return result;
}
