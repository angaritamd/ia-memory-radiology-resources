import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

const COLOR_MAP = {
  blue: { bgColor: "bg-blue-600", borderColor: "border-blue-500/30" },
  green: { bgColor: "bg-green-600", borderColor: "border-green-500/30" },
  purple: { bgColor: "bg-purple-600", borderColor: "border-purple-500/30" },
  orange: { bgColor: "bg-orange-600", borderColor: "border-orange-500/30" },
  red: { bgColor: "bg-red-600", borderColor: "border-red-500/30" },
  teal: { bgColor: "bg-teal-600", borderColor: "border-teal-500/30" },
  pink: { bgColor: "bg-pink-600", borderColor: "border-pink-500/30" },
  yellow: { bgColor: "bg-yellow-600", borderColor: "border-yellow-500/30" },
  indigo: { bgColor: "bg-indigo-600", borderColor: "border-indigo-500/30" },
  cyan: { bgColor: "bg-cyan-600", borderColor: "border-cyan-500/30" },
};

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "2", 10);

  try {
    const rows = await sql`
      SELECT
        s.id,
        s.project,
        s.session_date,
        s.session_time,
        s.summary,
        s.raw_chat,
        s.status,
        s.created_at,
        p.name  AS project_name,
        p.color AS project_color
      FROM sessions s
      LEFT JOIN projects p ON p.project_id = s.project
      ORDER BY s.created_at DESC
      LIMIT ${limit}
    `;

    const sessions = rows.map((row) => ({
      ...row,
      ...(COLOR_MAP[row.project_color] || COLOR_MAP["indigo"]),
    }));

    return Response.json(sessions);
  } catch (error) {
    console.error("Error fetching recent sessions:", error);
    return Response.json(
      { error: "Failed to fetch recent sessions" },
      { status: 500 },
    );
  }
}
