import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

export async function POST(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { session_id } = body;

    if (!session_id) {
      return Response.json({ error: "Missing session_id" }, { status: 400 });
    }

    // Get the session
    const [session] = await sql`
      SELECT * FROM sessions WHERE id = ${session_id}
    `;

    if (!session) {
      return Response.json({ error: "Session not found" }, { status: 404 });
    }

    // Update status to processing
    await sql`
      UPDATE sessions
      SET status = 'processing', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${session_id}
    `;

    // Get Webhook URL and project record in parallel
    const [settings, projectRows] = await Promise.all([
      sql`SELECT * FROM app_settings`,
      sql`SELECT * FROM projects WHERE project_id = ${session.project}`,
    ]);

    const webhookUrl = settings.find(
      (s) => s.setting_key === "webhook_url",
    )?.setting_value;

    const projectRecord = projectRows[0];

    if (webhookUrl) {
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: session.id,
          project: session.project,
          session_date: session.session_date,
          session_time: session.session_time || null,
          raw_chat: session.raw_chat,
          linear_project_id: projectRecord?.linear_project_id || null,
          summary: null,
          decisions: [],
          pending: [],
          artifacts: [],
        }),
      }).catch((err) => console.error("Webhook retry failed:", err));
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Error retrying session:", error);
    return Response.json({ error: "Failed to retry session" }, { status: 500 });
  }
}
