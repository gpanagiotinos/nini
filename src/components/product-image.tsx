"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";

/**
 * Product image from the shop. It loads straight from the shop without a
 * referrer, so the shop does not learn the address of this app. A broken
 * image falls back to the placeholder.
 */
export function ProductImage({ src, className }: { src: string | null; className: string }) {
  const { m } = useI18n();
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`flex items-center justify-center bg-surface-2 text-center text-[10px] text-muted ${className}`}>
        {m.list.noImage}
      </div>
    );
  }
  return (
    // The images come from many shop domains, so next/image with a fixed allow list does not fit.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`bg-white object-contain ${className}`}
    />
  );
}
