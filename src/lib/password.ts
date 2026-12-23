import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 32_768;
const r = 8;
const p = 1;
const keyLength = 64;

function deriveKey(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, {
    N,
    r,
    p,
    maxmem: 128 * 1024 * 1024,
  });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, nText, rText, pText, saltText, keyText, extra] = encoded.split("$");
  if (algorithm !== "scrypt" || extra !== undefined || !saltText || !keyText) return false;

  const n = Number(nText);
  const blockSize = Number(rText);
  const parallelization = Number(pText);
  const salt = Buffer.from(saltText, "base64url");
  const expected = Buffer.from(keyText, "base64url");
  if (
    n !== N ||
    blockSize !== r ||
    parallelization !== p ||
    salt.length !== 16 ||
    expected.length !== keyLength
  ) {
    return false;
  }

  const actual = await deriveKey(password, salt, {
    N,
    r,
    p,
    maxmem: 128 * 1024 * 1024,
  });
  return timingSafeEqual(actual, expected);
}

export function validPassword(password: string): boolean {
  return password.length >= 12 && Buffer.byteLength(password, "utf8") <= 1024;
}
