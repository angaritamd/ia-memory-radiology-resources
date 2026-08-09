import sql from "@/app/api/utils/sql";
import dns from "dns/promises";
import { requireAuth, internalError } from "@/app/api/utils/require-auth";

// Only these keys may be written through the API.
const ALLOWED_KEYS = new Set([
  "webhook_url",
  "app_secret",
  "github_token",
  "linear_api_key",
]);

const PRIVATE_V4 = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
];

async function validateWebhookUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "URL inválida";
  }

  if (url.protocol !== "https:") return "El webhook debe usar HTTPS";

  // Block SSRF into loopback, link-local and RFC1918 space.
  let addresses;
  try {
    addresses = await dns.lookup(url.hostname, { all: true });
  } catch {
    return "No se pudo resolver el host del webhook";
  }

  for (const { address, family } of addresses) {
    if (family === 4 && PRIVATE_V4.some((re) => re.test(address))) {
      return "El webhook no puede apuntar a una dirección privada";
    }
    if (family === 6 && (address === "::1" || /^f[cd]/i.test(address))) {
      return "El webhook no puede apuntar a una dirección privada";
    }
  }

  return null;
}

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const settings = await sql`SELECT * FROM app_settings`;
    const raw = settings.reduce((acc, curr) => {
      acc[curr.setting_key] = curr.setting_value;
      return acc;
    }, {});

    // Never expose sensitive keys to the frontend — return only presence booleans
    return Response.json({
      webhook_url: raw.webhook_url || "",
      app_secret_set: !!raw.app_secret,
      github_token_set: !!raw.github_token,
      linear_api_key_set: !!raw.linear_api_key,
    });
  } catch (error) {
    return internalError(error, "settings GET");
  }
}

export async function POST(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const payload = await request.json();

    // Partial update: only keys actually present in the body are written, so
    // saving one field can no longer blank out the others.
    const updates = [];
    for (const [key, value] of Object.entries(payload)) {
      if (!ALLOWED_KEYS.has(key)) continue;
      if (value === undefined || value === null || value === "") continue;

      if (key === "webhook_url") {
        const problem = await validateWebhookUrl(value);
        if (problem) return Response.json({ error: problem }, { status: 400 });
      }

      updates.push(sql`
        INSERT INTO app_settings (setting_key, setting_value) VALUES (${key}, ${value})
        ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value
      `);
    }

    if (updates.length === 0) {
      return Response.json(
        { error: "No se recibió ningún ajuste válido" },
        { status: 400 },
      );
    }

    await sql.transaction(updates);
    return Response.json({ success: true, updated: updates.length });
  } catch (error) {
    return internalError(error, "settings POST");
  }
}
