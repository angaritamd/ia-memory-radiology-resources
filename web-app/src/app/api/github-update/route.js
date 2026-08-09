import sql from "@/app/api/utils/sql";
import {
  requireAuth,
  requireAuthOrSignature,
  internalError,
} from "@/app/api/utils/require-auth";

// Vault repository that receives the generated memory files.
// Configure GITHUB_OWNER / GITHUB_REPO for your own deployment (see .env.example).
const OWNER = process.env.GITHUB_OWNER;
const REPO = process.env.GITHUB_REPO;

const SAFE_PROJECT_ID = /^[a-z0-9-]{1,64}$/;
const ALLOWED_FILES = new Set(["MEMORY.md", "CLAUDE.md"]);
const MAX_CONTENT_BYTES = 1_000_000;

/**
 * This route lends the server's GITHUB_TOKEN to its caller, so both the caller
 * and the target path must be constrained. project_id is checked against the
 * projects table so an authenticated caller cannot reach arbitrary repo paths.
 */
async function resolveTarget(project_id, file) {
  if (!SAFE_PROJECT_ID.test(project_id ?? "")) {
    return { error: "project_id inválido", status: 400 };
  }
  if (!ALLOWED_FILES.has(file)) {
    return { error: "file no permitido", status: 400 };
  }

  const [project] = await sql`
    SELECT project_id FROM projects WHERE project_id = ${project_id}
  `;
  if (!project) {
    return { error: "Proyecto no encontrado", status: 404 };
  }

  return {
    path: `${encodeURIComponent(project_id)}/${encodeURIComponent(file)}`,
  };
}

export async function POST(request) {
  const auth = await requireAuthOrSignature(request);
  if (!auth.ok) return auth.response;

  try {
    const { project_id, file, memory_content, commit_message } = auth.body ?? {};

    if (!memory_content) {
      return Response.json({ error: "memory_content is required" }, { status: 400 });
    }
    if (Buffer.byteLength(memory_content, "utf8") > MAX_CONTENT_BYTES) {
      return Response.json({ error: "memory_content demasiado grande" }, { status: 413 });
    }

    const target = await resolveTarget(project_id, file ?? "MEMORY.md");
    if (target.error) {
      return Response.json({ error: target.error }, { status: target.status });
    }

    const token = process.env.GITHUB_TOKEN;
    if (!token || !OWNER || !REPO) {
      return Response.json(
        { error: "GITHUB_TOKEN / GITHUB_OWNER / GITHUB_REPO not configured" },
        { status: 500 },
      );
    }

    const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${target.path}`;

    // Always fetch the current SHA fresh from GitHub — never cached, never stored
    let sha;
    try {
      const getRes = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      });
      if (getRes.ok) sha = (await getRes.json()).sha;
    } catch {
      // File doesn't exist yet — sha stays undefined and the PUT creates it
    }

    const putRes = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: commit_message || `Memory update: ${project_id}`,
        content: Buffer.from(memory_content).toString("base64"),
        ...(sha && { sha }),
      }),
    });

    const result = await putRes.json();

    if (!putRes.ok) {
      console.error(`GitHub PUT failed (${putRes.status}):`, result.message);
      return Response.json({ error: "No se pudo actualizar el archivo" }, { status: 502 });
    }

    return Response.json({
      success: true,
      sha: result.content.sha,
      path: result.content.path,
    });
  } catch (error) {
    return internalError(error, "github-update POST");
  }
}

export async function GET(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const project_id = searchParams.get("project_id");
    const file = searchParams.get("file") || "MEMORY.md";

    const target = await resolveTarget(project_id, file);
    if (target.error) {
      return Response.json({ error: target.error }, { status: target.status });
    }

    const token = process.env.GITHUB_TOKEN;
    if (!token || !OWNER || !REPO) {
      return Response.json(
        { error: "GITHUB_TOKEN / GITHUB_OWNER / GITHUB_REPO not configured" },
        { status: 500 },
      );
    }

    const res = await fetch(
      `https://api.github.com/repos/${OWNER}/${REPO}/contents/${target.path}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } },
    );

    if (res.status === 404) return Response.json({ exists: false, path: target.path });
    if (!res.ok) {
      return Response.json({ error: "No se pudo leer el archivo" }, { status: 502 });
    }

    const data = await res.json();
    return Response.json({
      exists: true,
      path: target.path,
      sha: data.sha,
      content: Buffer.from(data.content, "base64").toString("utf-8"),
      size: data.size,
    });
  } catch (error) {
    return internalError(error, "github-update GET");
  }
}
