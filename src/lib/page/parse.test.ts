import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToText, parsePage, parsePrice } from "./parse";

describe("parsePrice", () => {
  it.each([
    [499, 499],
    ["499", 499],
    ["499.90", 499.9],
    ["1.299,00", 1299],
    ["1,299.00", 1299],
    ["€ 1.049,5", 1049.5],
    ["1.299", 1299],
    ["", undefined],
    ["free", undefined],
    [-5, undefined],
  ])("parses %j", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });
});

describe("decodeEntities", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("Tom &amp; Jerry &#8364;5 &#x20AC;6 &euro;7 &unknown;")).toBe("Tom & Jerry €5 €6 €7 &unknown;");
  });
});

describe("htmlToText", () => {
  it("keeps table cells and lines and drops scripts", () => {
    const html = `<html><head><title>x</title></head><body><script>var a = 1;</script>
      <h1>Stroller</h1><table><tr><td>Folded size</td><td>60 x 50 x 30 cm</td></tr></table>
      <p>Weight&nbsp;9.5 kg</p></body></html>`;
    expect(htmlToText(html, 1000)).toBe("Stroller\nFolded size | 60 x 50 x 30 cm |\nWeight 9.5 kg");
  });

  it("shortens the text", () => {
    expect(htmlToText("<p>abcdef</p>", 3)).toBe("abc");
  });
});

describe("parsePage", () => {
  it("reads JSON-LD product data first", () => {
    const html = `<html><head>
      <meta property="og:title" content="OG title">
      <meta property="og:site_name" content="Baby Shop">
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},
        {"@type":"Product","name":"Cruiser 3 in 1 &amp; more","brand":{"@type":"Brand","name":"Acme"},
         "image":["/img/a.jpg"],"offers":{"@type":"Offer","price":"899.00","priceCurrency":"eur"}}]}</script>
      </head><body><p>Body</p></body></html>`;
    const page = parsePage(html, "https://www.shop.example/p/1");
    expect(page).toMatchObject({
      title: "Cruiser 3 in 1 & more",
      brand: "Acme",
      image: "https://www.shop.example/img/a.jpg",
      price: 899,
      currency: "EUR",
      shop: "Baby Shop",
      text: "Body",
    });
  });

  it("falls back to meta tags, the title and the host name", () => {
    const html = `<html><head><title>Bath tub | Shop</title>
      <meta content="12,90" property="product:price:amount"><meta property="product:price:currency" content="EUR">
      <meta property="og:image" content="javascript:alert(1)"></head><body></body></html>`;
    const page = parsePage(html, "https://www.babyshop.example/tub");
    expect(page).toMatchObject({ title: "Bath tub | Shop", price: 12.9, currency: "EUR", shop: "babyshop.example" });
    expect(page.image).toBeUndefined();
  });

  it("survives invalid JSON-LD", () => {
    const html = `<script type="application/ld+json">{not json</script><title>T</title>`;
    expect(parsePage(html, "https://a.example").title).toBe("T");
  });
});

describe("hostile pages", () => {
  it.each([
    ["unclosed meta tags", "<meta ".repeat(500000)],
    ["unclosed comments", "<!--".repeat(700000)],
    ["unclosed JSON-LD scripts", '<script type="application/ld+json">{'.repeat(80000)],
    ["unclosed tags", "<a".repeat(1000000)],
  ])("reads 3 MB of %s in linear time", (_name, html) => {
    const started = performance.now();
    parsePage(html.slice(0, 3 * 1024 * 1024), "https://a.example");
    expect(performance.now() - started).toBeLessThan(3000);
  });
});
