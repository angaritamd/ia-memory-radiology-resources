import { getToken } from "@auth/core/jwt";
import crypto from "crypto";
import sql from "@/app/api/utils/sql";

/**
 * Deny-by-default access control for API routes.
 *
 * Usage:
 *   const auth = await requireAuth(request);
 *   if (!auth.ok) return auth.response;
 *   // auth.userId is the session subject — never trust an id from the body
 */
export async function requireAuth(request) {
  const isSecure =
    process.env.AUTH_URL?.startsWith("https") ??
    request.url?.startsWith("https") ??
    false;

  let jwt = null;
  try {
    jwt = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET,
      secureCookie: isSecure,
    });
  } catch (error) {
    // Malformed Authorization headers make @auth/core throw (GHSA-xmf8-cvqr-rfgj).
    // Fail closed rather than letting the exception bubble into a 500.
    console.warn("requireAuth: getToken threw —", error.message);
  }

  if (!jwt?.sub) {
    return { ok: false, response: unauthorized() };
  }

  return { ok: true, userId: jwt.sub, email: jwt.email };
}

function unauthorized() {
  return Response.json({ error: "No autorizado" }, { status: 401 });
}

/**
 * HMAC-SHA256 signature check for machine callers (n8n), which have no session.
 *
 * The caller must send `x-signature` = hex HMAC of the raw request body, keyed
 * with app_settings.app_secret, and a `timestamp` field inside the body.
 *
 * Returns the parsed body on success so the caller does not read the stream twice.
 */
export async function requireSignature(request, { maxAgeMs = 5 * 60 * 1000 } = {}) {
  const raw = await request.text();

  let secret;
  try {
    const [row] = await sql`
      SELECT setting_value FROM app_settings WHERE setting_key = 'app_secret'
    `;
    secret = row?.setting_value;
  } catch (error) {
    console.error("requireSignature: no se pudo leer app_secret —", error.message);
    return { ok: false, response: unauthorized() };
  }

  // Fail closed: no secret configured means no caller can be trusted.
  if (!secret) {
    console.error("requireSignature: app_secret no configurado — rechazando");
    return { ok: false, response: unauthorized() };
  }

  const provided = request.headers.get("x-signature");
  if (!provided) return { ok: false, response: unauthorized() };

  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, response: unauthorized() };
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, response: Response.json({ error: "JSON inválido" }, { status: 400 }) };
  }

  // Reject replays of a previously captured (and validly signed) request.
  const ts = Date.parse(body?.timestamp ?? "");
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > maxAgeMs) {
    return {
      ok: false,
      response: Response.json({ error: "Timestamp ausente o expirado" }, { status: 401 }),
    };
  }

  return { ok: true, body };
}

/**
 * Accept either a logged-in user or a validly signed machine call.
 * Returns the parsed body so signed callers don't re-read the stream.
 */
export async function requireAuthOrSignature(request) {
  if (request.headers.get("x-signature")) {
    return requireSignature(request);
  }
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  return { ...auth, body: await request.json() };
}

/** Correlation-id error response — detail stays in the logs, not the client. */
export function internalError(error, context) {
  const errorId = crypto.randomUUID();
  console.error(`[${errorId}] ${context}:`, error);
  return Response.json({ error: "Error interno", id: errorId }, { status: 500 });
}
