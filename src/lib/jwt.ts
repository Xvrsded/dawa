import crypto from "crypto";

type JWTPayload = Record<string, any> & {
  exp?: number;
  iat?: number;
  nbf?: number;
  sub?: string;
};

function base64UrlEncode(input: Buffer | string): string {
  const buff = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buff
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): Buffer {
  const pad = 4 - (input.length % 4 || 4);
  const normalized =
    input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(pad);
  return Buffer.from(normalized, "base64");
}

export function signJWT(
  payload: JWTPayload,
  secret: string,
  options?: { expiresInSeconds?: number }
): string {
  const header = { alg: "HS256", typ: "JWT" };
  const iat = Math.floor(Date.now() / 1000);
  const exp = options?.expiresInSeconds
    ? iat + options.expiresInSeconds
    : undefined;

  const fullPayload: JWTPayload = { ...payload, iat };
  if (exp) fullPayload.exp = exp;

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto.createHmac("sha256", secret).update(data).digest();
  const encodedSignature = base64UrlEncode(signature);
  return `${data}.${encodedSignature}`;
}

export function verifyJWT<TPayload extends JWTPayload = JWTPayload>(
  token: string,
  secret: string
): { valid: boolean; payload?: TPayload; error?: string } {
  try {
    const parts = token.split(".");
    if (parts.length !== 3)
      return { valid: false, error: "Invalid token format" };
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const data = `${encodedHeader}.${encodedPayload}`;
    const expectedSig = base64UrlEncode(
      crypto.createHmac("sha256", secret).update(data).digest()
    );
    if (
      !crypto.timingSafeEqual(
        Buffer.from(expectedSig),
        Buffer.from(encodedSignature)
      )
    ) {
      return { valid: false, error: "Signature mismatch" };
    }
    const payloadStr = base64UrlDecode(encodedPayload).toString("utf8");
    const payload = JSON.parse(payloadStr) as TPayload;
    const now = Math.floor(Date.now() / 1000);
    if (payload.nbf && now < payload.nbf)
      return { valid: false, error: "Token not yet valid" };
    if (payload.exp && now >= payload.exp)
      return { valid: false, error: "Token expired" };
    return { valid: true, payload };
  } catch (err: any) {
    return { valid: false, error: err?.message || "Verification failed" };
  }
}

export type { JWTPayload };
