import { describe, expect, it } from "vitest";
import { isAllowedUrl, isPrivateAddress } from "./address";

describe("isPrivateAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::7f00:1", "2001:0:4136:e378::1", "fec0::1", "2002:7f00:1::1", "64:ff9b::7f00:1", "ff02::1", "not-an-ip"])(
    "blocks %s",
    (ip) => {
      expect(isPrivateAddress(ip)).toBe(true);
    },
  );

  it.each(["93.184.216.34", "172.32.0.1", "8.8.8.8", "2606:4700::1111", "::ffff:8.8.8.8", "2001:4860::8888"])("allows %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(false);
  });
});

describe("isAllowedUrl", () => {
  it.each([
    ["https://shop.example/p/1", true],
    ["http://shop.example:80/p", true],
    ["ftp://shop.example/p", false],
    ["https://user:pw@shop.example/", false],
    ["https://shop.example:8080/", false],
    ["http://localhost/", false],
    ["http://metadata.google.internal/", false],
  ])("%s -> %s", (url, allowed) => {
    expect(isAllowedUrl(new URL(url))).toBe(allowed);
  });
});
