import sql from "@/app/api/utils/sql";
import {
  requireAuthOrSignature,
  internalError,
} from "@/app/api/utils/require-auth";

// Detects unresolved n8n template expressions like {{ $('node').json.field }}
function isTemplate(value) {
  if (typeof value === "string") return /\{\{.*?\}\}/.test(value);
  if (Array.isArray(value))
    return value.some((v) => typeof v === "string" && /\{\{.*?\}\}/.test(v));
  return false;
}

export async function POST(request) {
  const auth = await requireAuthOrSignature(request);
  if (!auth.ok) return auth.response;

  try {
    const body = auth.body;

    const {
      session_id,
      summary,
      decisions,
      pending,
      artifacts,
      errors,
      continue_at,
    } = body;

    if (!session_id) {
      console.error("❌ UPDATE SESSION - Missing session_id");
      return Response.json({ error: "Missing session_id" }, { status: 400 });
    }

    // Guard: reject any field that still contains an unresolved n8n template string
    const templateFields = [];
    if (isTemplate(summary)) templateFields.push("summary");
    if (isTemplate(decisions)) templateFields.push("decisions");
    if (isTemplate(pending)) templateFields.push("pending");
    if (isTemplate(artifacts)) templateFields.push("artifacts");
    if (isTemplate(errors)) templateFields.push("errors");
    if (isTemplate(continue_at)) templateFields.push("continue_at");

    if (templateFields.length > 0) {
      console.error(
        "❌ UPDATE SESSION - Unresolved n8n template strings in fields:",
        templateFields,
      );
      // Log field names only — session bodies carry full chat transcripts.
      return Response.json(
        {
          error:
            "Unresolved n8n template expressions detected. Check your n8n workflow — the following fields contain '{{ }}' strings instead of real values.",
          fields: templateFields,
          hint: "Make sure each expression node outputs resolved values before the HTTP Request node sends data to this endpoint.",
        },
        { status: 400 },
      );
    }

    // Ensure arrays are properly formatted
    const decisionsArray = Array.isArray(decisions) ? decisions : [];
    const pendingArray = Array.isArray(pending) ? pending : [];
    const artifactsArray = Array.isArray(artifacts) ? artifacts : [];
    const errorsArray = Array.isArray(errors) ? errors : [];


    const result = await sql`
      UPDATE sessions
      SET
        summary    = ${summary || null},
        decisions  = ${JSON.stringify(decisionsArray)}::jsonb,
        pending    = ${JSON.stringify(pendingArray)}::jsonb,
        artifacts  = ${JSON.stringify(artifactsArray)}::jsonb,
        errors     = ${JSON.stringify(errorsArray)}::jsonb,
        continue_at = ${continue_at || null},
        status     = 'ready',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${parseInt(session_id)}
      RETURNING *
    `;

    if (!result || result.length === 0) {
      console.error("❌ UPDATE SESSION - Session not found:", session_id);
      return Response.json(
        { error: "Session not found", session_id },
        { status: 404 },
      );
    }

    const updatedSession = result[0];
    console.log("✅ UPDATE SESSION - Saved:", {
      id: updatedSession.id,
      project: updatedSession.project,
      status: updatedSession.status,
    });

    return Response.json({ success: true, session: updatedSession });
  } catch (error) {
    return internalError(error, "update-session");
  }
}
