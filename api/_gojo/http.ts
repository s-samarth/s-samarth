/**
 * Small request and response helpers shared by the Gojo endpoints. The
 * underscore keeps Vercel from turning this folder into functions.
 */

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** The caller's address, as Vercel's edge reports it. Only ever stored hashed. */
export const clientIp = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

const PRODUCTION = [/^https:\/\/(www\.)?samarthsaraswat\.com$/];
const PREVIEW = [/^https:\/\/[a-z0-9-]+\.vercel\.app$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

/**
 * Only this site's own pages may start or run a call. Browsers can't fake
 * the Origin header, so this keeps other sites from embedding Gojo; scripts
 * can, which is what the rate limits are for.
 */
export const fromOurPage = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  const allowed = process.env.VERCEL_ENV === "production" ? PRODUCTION : [...PRODUCTION, ...PREVIEW];
  return allowed.some((pattern) => pattern.test(origin));
};

/** Reads a JSON body no larger than `maxBytes`; null if it is too big or not JSON. */
export async function readJson(request: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    const body = JSON.parse(text);
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const isEmail = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
