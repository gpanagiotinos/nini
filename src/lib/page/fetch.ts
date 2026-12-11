import "server-only";
import { lookup } from "node:dns/promises";
import { isAllowedUrl, isPrivateAddress } from "./address";

/**
 * Downloads a shop page for the page reader. The link comes from a member, so
 * every address, including each redirect, must resolve to public IP
 * addresses only, and the download has a time and size limit.
 *
 * Known limit: fetch resolves the host name again after the check, so a DNS
 * server that answers differently the second time could still reach a private
 * address. Only signed-in members can start a download, which limits who
 * could try this.
 */

const TIMEOUT_MS = 8000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;

/** An honest user agent. Some shops block it, and the AI then reads the page through Google instead. */
const USER_AGENT = "Mozilla/5.0 (compatible; Nini/1.0; +https://github.com/gpanagiotinos/nini)";

export type FetchResult = { ok: true; html: string; url: string } | { ok: false; reason: "blocked" | "notHtml" | "failed" };

async function isPublicHost(url: URL): Promise<boolean> {
  if (!isAllowedUrl(url)) return false;
  try {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = await lookup(host, { all: true, verbatim: true });
    return addresses.length > 0 && addresses.every((a) => !isPrivateAddress(a.address));
  } catch {
    return false;
  }
}

async function readLimited(res: Response): Promise<Uint8Array | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      // Product data is near the top of a page, so a cut-off page is still useful.
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(Math.min(size, MAX_BYTES));
  let offset = 0;
  for (const c of chunks) {
    out.set(c.subarray(0, out.length - offset), offset);
    offset += c.byteLength;
    if (offset >= out.length) break;
  }
  return out;
}

function decode(bytes: Uint8Array, contentType: string): string {
  const charset = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

export async function fetchPage(link: string): Promise<FetchResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(link);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!(await isPublicHost(url))) return { ok: false, reason: "blocked" };
      const res = await fetch(url, {
        redirect: "manual",
        signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "el,en;q=0.8",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        await res.body?.cancel();
        if (!location) return { ok: false, reason: "failed" };
        url = new URL(location, url);
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel();
        return { ok: false, reason: "failed" };
      }
      const type = res.headers.get("content-type") ?? "";
      if (!/html/i.test(type)) {
        await res.body?.cancel();
        return { ok: false, reason: "notHtml" };
      }
      const bytes = await readLimited(res);
      if (!bytes) return { ok: false, reason: "failed" };
      return { ok: true, html: decode(bytes, type), url: url.href };
    }
    return { ok: false, reason: "failed" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
