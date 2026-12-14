import "server-only";
import { lookup, type LookupAddress, type LookupOptions } from "node:dns";
import { isIP } from "node:net";
import { Agent, fetch, type Response } from "undici";
import { isAllowedUrl, isPrivateAddress } from "./address";

/**
 * Downloads a shop page for the page reader. The link comes from a member, so
 * every connection, including each redirect, may only go to public IP
 * addresses, and the download has a time and size limit.
 *
 * The address check runs inside the connection: the agent's DNS lookup
 * refuses private addresses, so the address that was checked is the address
 * that is used. A host name that resolves to a public address for a check and
 * to a private one for the connection (DNS rebinding) therefore fails.
 */

const TIMEOUT_MS = 8000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;

/** An honest user agent. Some shops block it, and the AI then reads the page through Google instead. */
const USER_AGENT = "Mozilla/5.0 (compatible; Mpempe/1.0; +https://github.com/gpanagiotinos/mpempe)";

const BLOCKED = "EBLOCKEDADDRESS";

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** DNS lookup for the agent's connections that refuses private addresses. */
function publicOnlyLookup(hostname: string, options: LookupOptions, callback: LookupCallback) {
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, []);
    if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
      return callback(Object.assign(new Error(`Blocked address for ${hostname}`), { code: BLOCKED }), []);
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
}

const agent = new Agent({ connect: { lookup: publicOnlyLookup } });

function isBlockedError(error: unknown): boolean {
  for (let e = error as { code?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === BLOCKED) return true;
  }
  return false;
}

export type FetchResult = { ok: true; html: string; url: string } | { ok: false; reason: "blocked" | "notHtml" | "failed" };

/**
 * Checks the form of the link. An IP address in the link does not go through
 * DNS, so it is checked here. Host names are checked by publicOnlyLookup.
 */
function isAllowedTarget(url: URL): boolean {
  if (!isAllowedUrl(url)) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return isIP(host) === 0 || !isPrivateAddress(host);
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
      if (!isAllowedTarget(url)) return { ok: false, reason: "blocked" };
      const res = await fetch(url, {
        dispatcher: agent,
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
  } catch (error) {
    return { ok: false, reason: isBlockedError(error) ? "blocked" : "failed" };
  }
}
