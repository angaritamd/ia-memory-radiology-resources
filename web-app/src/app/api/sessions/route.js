import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const project = searchParams.get("project");

  try {
    let sessions;
    if (project) {
      // Get all sessions for a specific project (for project history page)
      sessions = await sql`
        SELECT * FROM sessions 
        WHERE project = ${project} 
        ORDER BY session_date DESC, created_at DESC
      `;
    } else {
      // Get all sessions for dashboard (to find latest per project regardless of status)
      sessions = await sql`
        SELECT * FROM sessions
        ORDER BY session_date DESC, created_at DESC
      `;
    }
    return Response.json(sessions);
  } catch (error) {
    console.error("Error fetching sessions:", error);
    return Response.json(
      { error: "Failed to fetch sessions" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { project, session_date, session_time, raw_chat } = body;

    console.log("📥 NEW SESSION - Creating session for project:", project);
    console.log("📥 NEW SESSION - Payload:", {
      project,
      session_date,
      session_time,
      raw_chat_length: raw_chat?.length,
    });

    // 1. Save to DB
    const [session] = await sql`
      INSERT INTO sessions (project, session_date, session_time, raw_chat, status)
      VALUES (${project}, ${session_date}, ${session_time || null}, ${raw_chat}, 'processing')
      RETURNING *
    `;

    console.log("✅ NEW SESSION - Created with ID:", session.id);

    // 2. Get Webhook URL and project data
    const [settings, projectRows] = await Promise.all([
      sql`SELECT * FROM app_settings`,
      sql`SELECT * FROM projects WHERE project_id = ${project}`,
    ]);

    const webhookUrl = settings.find(
      (s) => s.setting_key === "webhook_url",
    )?.setting_value;

    const projectRecord = projectRows[0];

    if (webhookUrl) {
      const webhookPayload = {
        session_id: session.id,
        project,
        session_date,
        session_time: session_time || null,
        raw_chat,
        // Project context — n8n uses these to write back structured data
        linear_project_id: projectRecord?.linear_project_id || null,
        // Placeholder fields n8n must fill in and send back to /api/update-session
        summary: null,
        decisions: [],
        pending: [],
        artifacts: [],
      };

      console.log("📤 NEW SESSION - Sending webhook to:", webhookUrl);
      console.log("📦 NEW SESSION - Webhook payload:", {
        session_id: webhookPayload.session_id,
        project: webhookPayload.project,
        linear_project_id: webhookPayload.linear_project_id,
        session_date: webhookPayload.session_date,
        raw_chat_length: webhookPayload.raw_chat?.length || 0,
      });

      // 3. Trigger External Webhook (Fire and forget)
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(webhookPayload),
      })
        .then((response) => {
          console.log("✅ Webhook response status:", response.status);
          return response.text();
        })
        .then((text) => {
          console.log("✅ Webhook response body:", text);
        })
        .catch((err) => {
          console.error("❌ Webhook trigger failed:", err);
          console.error("❌ Webhook URL was:", webhookUrl);
        });
    } else {
      console.warn("⚠️ NEW SESSION - No webhook URL configured");
    }

    return Response.json(session);
  } catch (error) {
    console.error("❌ Error creating session:", error);
    console.error("❌ Error message:", error.message);
    console.error("❌ Error stack:", error.stack);
    console.error("❌ Error details:", {
      name: error.name,
      code: error.code,
      detail: error.detail,
      hint: error.hint,
    });
    return Response.json(
      { error: "Failed to create session", details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return Response.json({ error: "Missing session id" }, { status: 400 });
    }

    await sql`DELETE FROM sessions WHERE id = ${id}`;

    return Response.json({ success: true });
  } catch (error) {
    console.error("Error deleting session:", error);
    return Response.json(
      { error: "Failed to delete session" },
      { status: 500 },
    );
  }
}
