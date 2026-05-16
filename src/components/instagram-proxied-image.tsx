"use client";

import { proxiedInstagramImageUrl } from "@/lib/instagram-image-proxy";
import Image, { type ImageProps } from "next/image";

type Props = Omit<ImageProps, "src"> & {
  src: string;
};

export function InstagramProxiedImage({ src, alt, ...props }: Props) {
  const proxied = proxiedInstagramImageUrl(src) ?? src;
  return <Image src={proxied} alt={alt} unoptimized {...props} />;
}
