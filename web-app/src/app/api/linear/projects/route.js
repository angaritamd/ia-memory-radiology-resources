import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

// GET /api/linear/projects — fetch all projects from Linear workspace
export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const settings = await sql`
      SELECT setting_value FROM app_settings WHERE setting_key = 'linear_api_key'
    `;
    const apiKey = settings[0]?.setting_value;

    if (!apiKey) {
      return Response.json(
        { error: "Linear API key not configured. Add it in Settings." },
        { status: 401 },
      );
    }

    const response = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: apiKey,
      },
      body: JSON.stringify({
        query: `{
          projects {
            nodes {
              id
              name
              color
            }
          }
        }`,
      }),
    });

    const data = await response.json();

    if (!response.ok || data.errors) {
      const msg =
        data.errors?.[0]?.message || `Linear API error: ${response.status}`;
      console.error("Linear API error:", msg);
      return Response.json({ error: msg }, { status: response.status || 400 });
    }

    const projects = data.data.projects.nodes;
    console.log(`✅ Fetched ${projects.length} Linear projects`);

    return Response.json({ projects });
  } catch (error) {
    console.error("Error fetching Linear projects:", error);
    return Response.json(
      { error: "Failed to fetch Linear projects", details: error.message },
      { status: 500 },
    );
  }
}
