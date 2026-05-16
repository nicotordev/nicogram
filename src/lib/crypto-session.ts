import { decryptCredential, encryptCredential } from "@/lib/crypto-password";

export type InstagramSessionCookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
};

export function encryptSessionCookies(cookies: InstagramSessionCookie[]): {
  cookiesCipher: string;
  cookiesIv: string;
  cookiesAuthTag: string;
} {
  const payload = encryptCredential(JSON.stringify(cookies));
  return {
    cookiesCipher: payload.passwordCipher,
    cookiesIv: payload.passwordIv,
    cookiesAuthTag: payload.passwordAuthTag,
  };
}

export function decryptSessionCookies(
  cookiesCipher: string,
  cookiesIv: string,
  cookiesAuthTag: string,
): InstagramSessionCookie[] {
  const raw = decryptCredential(cookiesCipher, cookiesIv, cookiesAuthTag);
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Formato de cookies de sesión inválido.");
  }
  return parsed as InstagramSessionCookie[];
}
