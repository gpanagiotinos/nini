import { BlockList, isIP } from "node:net";

/**
 * Checks for addresses the server must never download from. The server
 * downloads pages that members paste, so a link to a private address could
 * otherwise reach services inside AWS, such as the Lambda runtime API on
 * 127.0.0.1.
 */

// Two lists, because a BlockList also matches IPv4 addresses against IPv6
// rules for the IPv4-mapped range, which ::/8 below contains.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();

for (const [net, prefix] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // shared address space (carrier NAT)
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, including cloud metadata services
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // protocol assignments
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["224.0.0.0", 3], // multicast and reserved
] as const) {
  blockedV4.addSubnet(net, prefix, "ipv4");
}

for (const [net, prefix] of [
  ["::", 8], // unspecified, loopback, IPv4-compatible and IPv4-mapped forms
  ["64:ff9b::", 96], // NAT64 reaches IPv4 addresses
  ["64:ff9b:1::", 48], // local NAT64
  ["100::", 64], // discard
  ["2001::", 32], // Teredo carries an IPv4 address
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4 carries an IPv4 address
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated)
  ["ff00::", 8], // multicast
] as const) {
  blockedV6.addSubnet(net, prefix, "ipv6");
}

/** True for loopback, private, link-local, shared, multicast and reserved addresses, and for anything that is not an IP address. */
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return blockedV4.check(ip, "ipv4");
  if (version !== 6) return true;
  // An IPv4-mapped address in dotted form (::ffff:a.b.c.d) is judged by its IPv4 address.
  const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return blockedV4.check(mapped[1], "ipv4");
  return blockedV6.check(ip, "ipv6");
}

/** Checks the form of a pasted link: http or https, no credentials and the standard port. */
export function isAllowedUrl(url: URL): boolean {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return host !== "localhost" && !host.endsWith(".localhost") && !host.endsWith(".internal");
}
