import sql from "@/app/api/utils/sql";
import { requireAuth } from "@/app/api/utils/require-auth";

// Vault repository, as "owner/repo". Configure for your own deployment (see .env.example).
const GITHUB_REPO = `${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}`;
const GITHUB_BRANCH = "main";
const GITHUB_API = "https://api.github.com";

const COLOR_PALETTE = [
  "blue",
  "green",
  "purple",
  "orange",
  "red",
  "teal",
  "pink",
  "yellow",
  "indigo",
  "cyan",
];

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

function buildMemoryMd(name, projectId) {
  return `# ${name} — Session & Project Memory

## Project Identity
${name} — [description pending]

## Sessions
_No sessions yet._
`;
}

function buildClaudeMd(name, projectId) {
  return `# ${name} — Technical Memory

## Architecture
_To be populated._

## APIs & Integrations
_To be populated._

## Code Decisions
_To be populated._

## /done Protocol
When user types /done: update this file with technical decisions from current session and confirm with:
"${name} — Technical memory current."
`;
}

/** Always fetch the live SHA from GitHub — never use cached values. */
async function fetchCurrentSHA(token, filePath) {
  const url = `${GITHUB_API}/repos/${GITHUB_REPO}/contents/${filePath}?ref=${GITHUB_BRANCH}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (res.status === 404) return { sha: null, exists: false };
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Failed to fetch SHA: ${data.message || res.status}`);
  }
  const data = await res.json();
  return { sha: data.sha, exists: true };
}

/** Push a file to GitHub. sha=null means create new. */
async function pushFile(token, filePath, content, sha, commitMessage) {
  const url = `${GITHUB_API}/repos/${GITHUB_REPO}/contents/${filePath}`;
  const body = {
    message: commitMessage,
    content: Buffer.from(content).toString("base64"),
    branch: GITHUB_BRANCH,
    ...(sha ? { sha } : {}),
  };
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `GitHub API error ${res.status}`);
    err.status = res.status;
    err.isSHAMismatch = res.status === 409 || res.status === 422;
    throw err;
  }
  return data;
}

/**
 * Create or update a GitHub file — always fetches live SHA before writing.
 * Auto-retries once on SHA mismatch (409/422).
 */
async function createGitHubFile({ token, projectId, filename, content, name }) {
  const filePath = `${projectId}/${filename}`;
  const commitMessage = `chore: create ${filename} for project ${name}`;

  const attempt = async () => {
    const { sha } = await fetchCurrentSHA(token, filePath);
    console.log(`📡 Live SHA for ${filePath}: ${sha || "(new file)"}`);
    return pushFile(token, filePath, content, sha, commitMessage);
  };

  try {
    return await attempt();
  } catch (err) {
    if (err.isSHAMismatch) {
      console.warn(
        `⚠️ SHA mismatch on ${filePath} — retrying with fresh SHA...`,
      );
      return await attempt();
    }
    throw err;
  }
}

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const rows = await sql`SELECT * FROM projects ORDER BY created_at ASC`;
    const projects = rows.map((p) => ({
      ...p,
      ...(COLOR_MAP[p.color] || COLOR_MAP["indigo"]),
    }));
    return Response.json(projects);
  } catch (error) {
    console.error("Error fetching projects:", error);
    return Response.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { name, project_id } = await request.json();

    if (!name || !project_id) {
      return Response.json(
        { error: "name and project_id are required" },
        { status: 400 },
      );
    }
    if (!/^[a-z0-9-]+$/.test(project_id)) {
      return Response.json(
        {
          error:
            "Project ID must be lowercase letters, numbers, or hyphens only",
        },
        { status: 400 },
      );
    }

    // Pick next unused color
    const existing = await sql`SELECT color FROM projects`;
    const usedColors = existing.map((p) => p.color);
    const nextColor =
      COLOR_PALETTE.find((c) => !usedColors.includes(c)) ||
      COLOR_PALETTE[existing.length % COLOR_PALETTE.length];

    // 1. Create in DB
    const [project] = await sql`
      INSERT INTO projects (project_id, name, color)
      VALUES (${project_id}, ${name}, ${nextColor})
      RETURNING *
    `;
    console.log("✅ Project created in DB:", project.id);

    // 2. Create GitHub files
    const githubResults = { memory: null, claude: null, error: null };
    try {
      // Get token from app_settings, fallback to env
      const settings =
        await sql`SELECT setting_value FROM app_settings WHERE setting_key = 'github_token'`;
      const token = settings[0]?.setting_value || process.env.GITHUB_TOKEN;

      if (!token) {
        githubResults.error = "No GitHub token configured. Add it in Settings.";
        console.warn("⚠️ No GitHub token found — skipping file creation");
      } else {
        const memoryContent = buildMemoryMd(name, project_id);
        const claudeContent = buildClaudeMd(name, project_id);

        const [memResult, claudeResult] = await Promise.allSettled([
          createGitHubFile({
            token,
            projectId: project_id,
            filename: "MEMORY.md",
            content: memoryContent,
            name,
          }),
          createGitHubFile({
            token,
            projectId: project_id,
            filename: "CLAUDE.md",
            content: claudeContent,
            name,
          }),
        ]);

        githubResults.memory =
          memResult.status === "fulfilled"
            ? { ok: true, path: `${project_id}/MEMORY.md` }
            : { ok: false, error: memResult.reason?.message };

        githubResults.claude =
          claudeResult.status === "fulfilled"
            ? { ok: true, path: `${project_id}/CLAUDE.md` }
            : { ok: false, error: claudeResult.reason?.message };

        console.log("📁 GitHub MEMORY.md:", githubResults.memory);
        console.log("📁 GitHub CLAUDE.md:", githubResults.claude);
      }
    } catch (ghErr) {
      console.error("❌ GitHub error:", ghErr);
      githubResults.error = ghErr.message;
    }

    return Response.json({
      ...project,
      ...(COLOR_MAP[project.color] || COLOR_MAP["indigo"]),
      github: githubResults,
    });
  } catch (error) {
    console.error("Error creating project:", error);
    if (error.message?.includes("unique") || error.code === "23505") {
      return Response.json(
        { error: "A project with that ID already exists" },
        { status: 409 },
      );
    }
    return Response.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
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

    // Delete all sessions for this project first, then the project itself
    await sql.transaction([
      sql`DELETE FROM sessions WHERE project = ${project_id}`,
      sql`DELETE FROM projects WHERE project_id = ${project_id}`,
    ]);

    console.log("🗑️ Deleted project and sessions for:", project_id);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Error deleting project:", error);
    return Response.json(
      { error: "Failed to delete project" },
      { status: 500 },
    );
  }
}

export async function PATCH(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { project_id, linear_project_id } = await request.json();

    if (!project_id) {
      return Response.json(
        { error: "project_id is required" },
        { status: 400 },
      );
    }

    const [updated] = await sql`
      UPDATE projects
      SET linear_project_id = ${linear_project_id || null}
      WHERE project_id = ${project_id}
      RETURNING *
    `;

    if (!updated) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }

    console.log(
      `🔗 Paired project ${project_id} → Linear ${linear_project_id || "none"}`,
    );
    return Response.json({
      success: true,
      project: {
        ...updated,
        ...(COLOR_MAP[updated.color] || COLOR_MAP["indigo"]),
      },
    });
  } catch (error) {
    console.error("Error updating project pairing:", error);
    return Response.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}
