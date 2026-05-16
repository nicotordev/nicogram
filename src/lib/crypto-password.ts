import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KDF_SALT = "nicogram:credential:v1";

/** Derives a 32-byte key from SECRET_KEY (do not store this output). */
function deriveKey(secret: string): Buffer {
  return crypto.scryptSync(secret, KDF_SALT, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
}

export function getSecretKey(): string {
  const k = process.env.SECRET_KEY;
  if (!k || k.trim().length < 16) {
    throw new Error(
      "SECRET_KEY debe estar definida en el entorno (mínimo 16 caracteres).",
    );
  }
  return k.trim();
}

export function encryptCredential(plainText: string): {
  passwordCipher: string;
  passwordIv: string;
  passwordAuthTag: string;
} {
  const key = deriveKey(getSecretKey());
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  });
  const ciphertext = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    passwordCipher: ciphertext.toString("base64"),
    passwordIv: iv.toString("base64"),
    passwordAuthTag: authTag.toString("base64"),
  };
}

/** Para uso futuro (p. ej. login contra Instagram); no exponer al cliente. */
export function decryptCredential(
  passwordCipher: string,
  passwordIv: string,
  passwordAuthTag: string,
): string {
  const key = deriveKey(getSecretKey());
  const iv = Buffer.from(passwordIv, "base64");
  const ciphertext = Buffer.from(passwordCipher, "base64");
  const authTag = Buffer.from(passwordAuthTag, "base64");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}
