/**
 * Reads product data from the HTML of a shop page without the AI. Most shops
 * publish their products for search engines as JSON-LD (schema.org Product)
 * and Open Graph meta tags, which give the name, image, brand and price for
 * free. The visible text goes to the AI for the specifications.
 */

export type PageData = {
  title?: string;
  brand?: string;
  description?: string;
  image?: string;
  price?: number;
  currency?: string;
  shop?: string;
  /** Visible text of the page, shortened to maxText characters. */
  text: string;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  euro: "€",
  pound: "£",
  times: "×",
  ndash: "-",
  mdash: "-",
  hellip: "...",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

function clean(value: unknown, max = 200): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = decodeEntities(value).replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : undefined;
}

/**
 * Parses a price such as 499, "499.90", "1.299,00" or "€ 1,299.00".
 * The last separator followed by one or two digits is the decimal separator.
 */
export function parsePrice(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : undefined;
  if (typeof value !== "string") return undefined;
  const digits = value.replace(/[^\d.,]/g, "");
  if (!digits) return undefined;
  const decimal = digits.match(/[.,](\d{1,2})$/);
  const whole = (decimal ? digits.slice(0, -decimal[0].length) : digits).replace(/[.,]/g, "");
  const n = Number(decimal ? `${whole}.${decimal[1]}` : whole);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Attributes of every <meta> tag, keyed by property or name in lower case. */
export function readMetaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
      attrs.set(m[1].toLowerCase(), m[3] ?? m[4] ?? "");
    }
    const key = (attrs.get("property") ?? attrs.get("name") ?? attrs.get("itemprop"))?.toLowerCase();
    const content = attrs.get("content");
    if (key && content !== undefined && !tags.has(key)) tags.set(key, content);
  }
  return tags;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasType(node: Json, type: string): boolean {
  const t = node["@type"];
  return t === type || (Array.isArray(t) && t.includes(type));
}

/** Product and ProductGroup objects anywhere in a JSON-LD document. */
export function findProducts(node: unknown, found: Json[] = [], depth = 0): Json[] {
  if (depth > 6) return found;
  if (Array.isArray(node)) {
    for (const child of node) findProducts(child, found, depth + 1);
  } else if (isObject(node)) {
    if (hasType(node, "Product") || hasType(node, "ProductGroup")) found.push(node);
    for (const key of ["@graph", "mainEntity", "itemListElement", "item"]) {
      if (key in node) findProducts(node[key], found, depth + 1);
    }
  }
  return found;
}

function readJsonLd(html: string): Json[] {
  const products: Json[] = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      findProducts(JSON.parse(m[1].trim()), products);
    } catch {
      // Shops sometimes publish invalid JSON-LD. The meta tags and the AI still apply.
    }
  }
  return products;
}

function firstString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstString(value[0]);
  if (isObject(value)) return firstString(value.url ?? value.contentUrl ?? value.name);
  return undefined;
}

/** Price and currency of the first offer, including AggregateOffer and nested variants. */
function readOffer(product: Json): { price?: number; currency?: string } {
  const offers = Array.isArray(product.offers) ? product.offers : [product.offers];
  for (const offer of offers) {
    if (!isObject(offer)) continue;
    const spec = isObject(offer.priceSpecification) ? offer.priceSpecification : {};
    const price = parsePrice(offer.price ?? offer.lowPrice ?? spec.price);
    if (price !== undefined) {
      const currency = clean(offer.priceCurrency ?? spec.priceCurrency, 3)?.toUpperCase();
      return { price, currency };
    }
  }
  const variants = Array.isArray(product.hasVariant) ? product.hasVariant : [];
  for (const variant of variants) {
    if (isObject(variant)) {
      const found = readOffer(variant);
      if (found.price !== undefined) return found;
    }
  }
  return {};
}

function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(decodeEntities(value.trim()), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href.slice(0, 2000) : undefined;
  } catch {
    return undefined;
  }
}

const BLOCK_TAGS = /<\/?(p|div|section|article|li|ul|ol|tr|table|h[1-6]|dt|dd|dl|br|hr|header|footer)\b[^>]*>/gi;

/**
 * Visible text of a page, with line breaks for block elements and " | "
 * between table cells, so specification tables stay readable for the AI.
 */
export function htmlToText(html: string, maxText: number): string {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<head\b[\s\S]*?<\/head>/gi, " ")
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(BLOCK_TAGS, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(body)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && line !== "|")
    .join("\n")
    .slice(0, maxText);
}

export function parsePage(html: string, pageUrl: string, maxText = 20000): PageData {
  const meta = readMetaTags(html);
  const product = readJsonLd(html)[0] ?? {};
  const offer = readOffer(product);
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];

  let shop = clean(meta.get("og:site_name"), 100);
  if (!shop) {
    try {
      shop = new URL(pageUrl).hostname.replace(/^www\./, "");
    } catch {
      shop = undefined;
    }
  }

  const metaPrice = parsePrice(meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("price"));
  const metaCurrency = clean(
    meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? meta.get("pricecurrency"),
    3,
  )?.toUpperCase();

  const currency = offer.price !== undefined ? offer.currency : metaCurrency;

  return {
    title: clean(product.name) ?? clean(meta.get("og:title")) ?? clean(meta.get("twitter:title")) ?? clean(titleTag),
    brand: clean(firstString(product.brand), 100) ?? clean(meta.get("product:brand"), 100),
    description: clean(product.description, 1000) ?? clean(meta.get("og:description"), 1000) ?? clean(meta.get("description"), 1000),
    image: absoluteUrl(firstString(product.image) ?? meta.get("og:image") ?? meta.get("twitter:image"), pageUrl),
    price: offer.price ?? metaPrice,
    currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : undefined,
    shop,
    text: htmlToText(html, maxText),
  };
}
