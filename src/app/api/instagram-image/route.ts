import { readCachedImage } from "@/lib/instagram-image-cache";
import { isAllowedInstagramImageUrl } from "@/lib/instagram-image-proxy";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const accountId = params.get("accountId")?.trim();
  const key = params.get("key")?.trim();

  if (accountId && key) {
    const cached = await readCachedImage(accountId, key);
    if (!cached) {
      return new Response("Imagen en caché no encontrada", { status: 404 });
    }
    return imageResponse(cached.body, cached.contentType);
  }

  const raw = params.get("url");
  if (!raw || !isAllowedInstagramImageUrl(raw)) {
    return new Response("URL no permitida", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(raw, {
      headers: {
        Accept: "image/*,*/*",
        Referer: "https://www.instagram.com/",
        "User-Agent":
          process.env.AUTOMATION_USER_AGENT ??
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });
  } catch {
    return new Response("Error al obtener la imagen", { status: 502 });
  }

  if (!upstream.ok) {
    return new Response("Imagen no disponible", { status: upstream.status });
  }

  const body = Buffer.from(await upstream.arrayBuffer());
  const contentType =
    upstream.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";

  return imageResponse(body, contentType);
}

function imageResponse(body: Buffer, contentType: string): Response {
  return new Response(body as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}
