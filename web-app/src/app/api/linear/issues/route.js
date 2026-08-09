import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

const PRIORITY_MAP = {
  0: { label: "No priority", dot: "bg-gray-500" },
  1: { label: "Urgent", dot: "bg-red-500" },
  2: { label: "High", dot: "bg-orange-500" },
  3: { label: "Medium", dot: "bg-yellow-500" },
  4: { label: "Low", dot: "bg-blue-500" },
};

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const project_id = searchParams.get("project_id");

    if (!project_id) {
      return Response.json(
        { error: "project_id is required" },
        { status: 400 },
      );
    }

    // Get Linear API key from app_settings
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

    // Get linear_project_id from the projects table
    const projects = await sql`
      SELECT name, linear_project_id FROM projects WHERE project_id = ${project_id}
    `;
    const project = projects[0];
    const linearProjectId = project?.linear_project_id;

    if (!linearProjectId) {
      return Response.json(
        {
          error:
            "Este proyecto no tiene un Linear project emparejado. Configúralo en Settings → Linear Integration.",
          notPaired: true,
        },
        { status: 404 },
      );
    }

    // Filter issues by the paired linear_project_id
    const response = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: apiKey,
      },
      body: JSON.stringify({
        query: `{
          issues(filter: { project: { id: { eq: "${linearProjectId}" } } }) {
            nodes {
              id
              title
              identifier
              state { name type color }
              priority
              assignee { name }
              createdAt
              updatedAt
              url
            }
          }
        }`,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Linear API error:", response.status, data);
      return Response.json(
        { error: `Linear API error: ${response.status}` },
        { status: response.status },
      );
    }

    if (data.errors) {
      console.error("Linear GraphQL errors:", data.errors);
      return Response.json(
        { error: data.errors[0]?.message || "GraphQL error" },
        { status: 400 },
      );
    }

    const issues = (data.data?.issues?.nodes || []).map((issue) => ({
      ...issue,
      priorityInfo: PRIORITY_MAP[issue.priority] || PRIORITY_MAP[0],
    }));

    console.log(
      `✅ Fetched ${issues.length} issues for Linear project ${linearProjectId}`,
    );

    return Response.json({ issues, projectName: project?.name });
  } catch (error) {
    console.error("Error fetching Linear issues:", error);
    return Response.json(
      { error: "Failed to fetch Linear issues", details: error.message },
      { status: 500 },
    );
  }
}
