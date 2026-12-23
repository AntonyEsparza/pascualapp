export const SESSION_COOKIE_NAME = "unifilar_session";

const DEFAULT_USER = "Test";
const DEFAULT_PASS = "test2027";
const DEFAULT_SECRET = "unifilarcad-pascualapp-session-secret-2027";

function getSecret(): string {
  return process.env.AUTH_SECRET || DEFAULT_SECRET;
}

export function validateCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.AUTH_USER || DEFAULT_USER;
  const expectedPass = process.env.AUTH_PASS || DEFAULT_PASS;
  return username.trim() === expectedUser && password === expectedPass;
}

async function hmacSign(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createSessionToken(username: string): Promise<string> {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
  const payload = `${username}|${exp}`;
  const sig = await hmacSign(payload);
  return `${payload}|${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ valid: boolean; username?: string }> {
  if (!token) return { valid: false };
  const parts = token.split("|");
  if (parts.length !== 3) return { valid: false };

  const [username, expStr, providedSig] = parts;
  const exp = Number(expStr);
  if (!username || !Number.isFinite(exp) || Date.now() > exp) {
    return { valid: false };
  }

  const expectedSig = await hmacSign(`${username}|${expStr}`);
  if (providedSig.length !== expectedSig.length) {
    return { valid: false };
  }

  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < expectedSig.length; i++) {
    diff |= providedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (diff !== 0) return { valid: false };

  return { valid: true, username };
}
