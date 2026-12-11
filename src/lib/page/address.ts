import { isIP } from "node:net";

/**
 * Checks for addresses the server must never download from. The server
 * downloads pages that members paste, so a link to a private address could
 * otherwise reach services inside AWS, such as the Lambda runtime API on
 * 127.0.0.1.
 */

function ipv4ToNumber(ip: string): number {
  return ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);
}

const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
];

function isPrivateV4(ip: string): boolean {
  const n = ipv4ToNumber(ip);
  return PRIVATE_V4.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return ((n & mask) >>> 0) === ((ipv4ToNumber(base) & mask) >>> 0);
  });
}

/** True for loopback, private, link-local, shared, multicast and reserved addresses. */
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateV4(ip);
  if (version !== 6) return true;

  const lower = ip.toLowerCase();
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible forms carry an IPv4 address.
  const mapped = lower.match(/^::(ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateV4(mapped[2]);
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("::ffff:")) return true;
  const first = parseInt(lower.split(":")[0] || "0", 16);
  return (
    (first & 0xfe00) === 0xfc00 || // fc00::/7 unique local
    (first & 0xffc0) === 0xfe80 || // fe80::/10 link-local
    (first & 0xff00) === 0xff00 || // ff00::/8 multicast
    first === 0x64 || // 64:ff9b::/96 NAT64 can reach IPv4 addresses
    first === 0x2002 // 2002::/16 6to4 carries an IPv4 address
  );
}

/** Checks the form of a pasted link: http or https, no credentials and the standard port. */
export function isAllowedUrl(url: URL): boolean {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return host !== "localhost" && !host.endsWith(".localhost") && !host.endsWith(".internal");
}
