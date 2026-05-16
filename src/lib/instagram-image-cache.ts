import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { APIRequestContext } from "playwright";
import { isAllowedInstagramImageUrl } from "@/lib/instagram-image-proxy";

const CACHE_ROOT = path.join(process.cwd(), "data", "instagram-image-cache");

export function imageCacheKey(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 32);
}

function cacheDir(accountId: string): string {
  return path.join(CACHE_ROOT, accountId);
}

function cacheBodyPath(accountId: string, key: string): string {
  return path.join(cacheDir(accountId), `${key}.img`);
}

function cacheMetaPath(accountId: string, key: string): string {
  return path.join(cacheDir(accountId), `${key}.json`);
}

export function cachedImageApiUrl(accountId: string, key: string): string {
  return `/api/instagram-image?accountId=${encodeURIComponent(accountId)}&key=${encodeURIComponent(key)}`;
}

export async function readCachedImage(
  accountId: string,
  key: string,
): Promise<{ body: Buffer; contentType: string } | null> {
  if (!/^[a-f0-9]{32}$/i.test(key)) return null;
  try {
    const metaRaw = await readFile(cacheMetaPath(accountId, key), "utf8");
    const meta = JSON.parse(metaRaw) as { contentType?: string };
    const body = await readFile(cacheBodyPath(accountId, key));
    return {
      body,
      contentType: meta.contentType ?? "image/jpeg",
    };
  } catch {
    return null;
  }
}

async function cacheExists(accountId: string, key: string): Promise<boolean> {
  try {
    await access(cacheBodyPath(accountId, key));
    return true;
  } catch {
    return false;
  }
}

export async function cacheInstagramImageFromBrowser(
  request: APIRequestContext,
  accountId: string,
  url: string | null | undefined,
): Promise<string | null> {
  const trimmed = url?.trim();
  if (!trimmed || !isAllowedInstagramImageUrl(trimmed)) return trimmed ?? null;

  const key = imageCacheKey(trimmed);
  if (await cacheExists(accountId, key)) {
    return cachedImageApiUrl(accountId, key);
  }

  let response;
  try {
    response = await request.get(trimmed, {
      headers: {
        Accept: "image/*,*/*",
        Referer: "https://www.instagram.com/",
      },
    });
  } catch {
    return trimmed;
  }

  if (!response.ok()) return trimmed;

  const body = Buffer.from(await response.body());
  const contentType =
    response.headers()["content-type"]?.split(";")[0] ?? "image/jpeg";

  await mkdir(cacheDir(accountId), { recursive: true });
  await writeFile(cacheBodyPath(accountId, key), body);
  await writeFile(
    cacheMetaPath(accountId, key),
    JSON.stringify({ contentType, sourceUrl: trimmed }),
  );

  return cachedImageApiUrl(accountId, key);
}
