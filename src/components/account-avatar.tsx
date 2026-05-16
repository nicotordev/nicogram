"use client";

import { normalizeInstagramImageUrl } from "@/lib/instagram-profile";
import { proxiedInstagramImageUrl } from "@/lib/instagram-image-proxy";
import { useState } from "react";

export function AccountAvatar({
  imageURL,
  username,
  size = 40,
  className = "",
}: {
  imageURL: string | null;
  username: string;
  size?: number;
  className?: string;
}) {
  const initial = username.slice(0, 1).toUpperCase();
  const dimStyle = { width: size, height: size };
  const src = proxiedInstagramImageUrl(normalizeInstagramImageUrl(imageURL));
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`Avatar de @${username}`}
        width={size}
        height={size}
        className={`shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700 ${className}`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      style={dimStyle}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-200 to-zinc-300 text-sm font-semibold text-zinc-700 ring-1 ring-zinc-300 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-200 dark:ring-zinc-600 ${className}`}
      aria-hidden
    >
      {initial}
    </div>
  );
}
