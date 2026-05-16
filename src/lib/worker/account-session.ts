import { launchHumanBrowser } from "@/lib/automation/browser";
import { decryptCredential } from "@/lib/crypto-password";
import type { InstagramSessionCookie } from "@/lib/crypto-session";

export type WorkerAccount = {
  id: string;
  username: string;
  passwordCipher: string;
  passwordIv: string;
  passwordAuthTag: string;
  proxy: {
    protocol: string;
    host: string;
    port: number;
    username: string | null;
    passwordCipher: string | null;
    passwordIv: string | null;
    passwordAuthTag: string | null;
  } | null;
};

export function toSessionCookies(
  cookies: Awaited<
    ReturnType<Awaited<ReturnType<typeof launchHumanBrowser>>["cookies"]>
  >,
): InstagramSessionCookie[] {
  const relevant = new Set([
    "sessionid",
    "csrftoken",
    "ds_user_id",
    "mid",
    "ig_did",
    "rur",
  ]);
  return cookies
    .filter((c) => relevant.has(c.name))
    .map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite as InstagramSessionCookie["sameSite"],
    }));
}

export function buildProxy(proxy: NonNullable<WorkerAccount["proxy"]>): {
  server: string;
  username?: string;
  password?: string;
} {
  const server = `${proxy.protocol}://${proxy.host}:${proxy.port}`;
  let password: string | undefined;
  if (proxy.passwordCipher && proxy.passwordIv && proxy.passwordAuthTag) {
    password = decryptCredential(
      proxy.passwordCipher,
      proxy.passwordIv,
      proxy.passwordAuthTag,
    );
  }
  return {
    server,
    username: proxy.username ?? undefined,
    password,
  };
}
