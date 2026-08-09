import React, { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Brain,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Package,
  Settings as SettingsIcon,
  LogOut,
  PlusCircle,
  X,
  Github,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { toast, Toaster } from "sonner";
import useUser from "@/utils/useUser";

// Vault repository shown in the UI. Configure via .env (see .env.example).
const VAULT_OWNER = process.env.NEXT_PUBLIC_GITHUB_OWNER || "<github-owner>";
const VAULT_REPO = process.env.NEXT_PUBLIC_GITHUB_REPO || "<vault-repo>";

// Helper: check if session is failed (processing > 30 minutes)
function isSessionFailed(session) {
  if (session.status !== "processing") return false;
  const createdAt = new Date(session.created_at);
  const now = new Date();
  const diffMinutes = (now - createdAt) / 1000 / 60;
  return diffMinutes > 30;
}

function NewProjectModal({ onClose }) {
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [idTouched, setIdTouched] = useState(false);
  const [result, setResult] = useState(null); // holds server response after success
  const queryClient = useQueryClient();

  const handleNameChange = (e) => {
    const val = e.target.value;
    setName(val);
    if (!idTouched) {
      setProjectId(
        val
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9-]/g, ""),
      );
    }
  };

  const handleIdChange = (e) => {
    setIdTouched(true);
    setProjectId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          project_id: projectId.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create project");
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setResult(data); // show the success panel
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Please enter a project name");
    if (!projectId.trim()) return toast.error("Please enter a project ID");
    mutation.mutate();
  };

  const ghOk = result?.github?.memory?.ok && result?.github?.claude?.ok;
  const ghPartial =
    result?.github &&
    !result?.github?.error &&
    (result?.github?.memory?.ok || result?.github?.claude?.ok) &&
    !ghOk;

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50"
      onClick={result ? undefined : onClose}
    >
      <div
        className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-8 max-w-md w-full mx-4 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {result ? (
          /* ── Success panel ── */
          <div className="space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">Project Created!</h2>
              <button
                onClick={onClose}
                className="p-1 hover:bg-white/10 rounded-lg transition-colors text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* DB row */}
              <div className="flex items-center gap-3 p-3 bg-green-500/10 border border-green-500/20 rounded-xl">
                <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-green-300">Database</p>
                  <p className="text-xs text-gray-400">
                    Project{" "}
                    <span className="font-mono text-white">
                      {result.project_id}
                    </span>{" "}
                    created successfully
                  </p>
                </div>
              </div>

              {/* GitHub section */}
              {result.github?.error &&
              !result.github?.memory &&
              !result.github?.claude ? (
                <div className="flex items-start gap-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                  <AlertCircle className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-yellow-300">
                      GitHub — Skipped
                    </p>
                    <p className="text-xs text-gray-400">
                      {result.github.error}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <StatusRow
                    ok={result.github?.memory?.ok}
                    label="MEMORY.md"
                    path={result.github?.memory?.path}
                    error={result.github?.memory?.error}
                  />
                  <StatusRow
                    ok={result.github?.claude?.ok}
                    label="CLAUDE.md"
                    path={result.github?.claude?.path}
                    error={result.github?.claude?.error}
                  />
                </>
              )}
            </div>

            {ghOk && (
              <p className="text-xs text-center text-gray-500">
                Files created in{" "}
                <span className="text-indigo-400 font-mono">
                  {VAULT_OWNER}/{VAULT_REPO} / {result.project_id}/
                </span>
              </p>
            )}

            <button
              onClick={onClose}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          /* ── Form ── */
          <>
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-white">New Project</h2>
              <button
                onClick={onClose}
                className="p-1 hover:bg-white/10 rounded-lg transition-colors text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Project Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. My Project"
                  value={name}
                  onChange={handleNameChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Project ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. my-project"
                  value={projectId}
                  onChange={handleIdChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono text-sm"
                />
                <p className="text-xs text-gray-500">
                  Lowercase letters, numbers and hyphens only. Cannot be changed
                  later.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-gray-500 pt-1">
                <Github className="w-3.5 h-3.5 text-gray-400" />
                <span>
                  Will also create{" "}
                  <span className="font-mono text-gray-400">MEMORY.md</span> and{" "}
                  <span className="font-mono text-gray-400">CLAUDE.md</span> in
                  GitHub
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    mutation.isPending || !name.trim() || !projectId.trim()
                  }
                  className="flex-1 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {mutation.isPending ? (
                    <>
                      <div className="h-4 w-4 rounded-full border-2 border-white border-b-transparent" />{" "}
                      Creating...
                    </>
                  ) : (
                    <>
                      <PlusCircle className="w-4 h-4" /> Create Project
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function StatusRow({ ok, label, path, error }) {
  return (
    <div
      className={`flex items-start gap-3 p-3 rounded-xl border ${ok ? "bg-green-500/10 border-green-500/20" : "bg-red-500/10 border-red-500/20"}`}
    >
      {ok ? (
        <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
      )}
      <div>
        <p
          className={`text-sm font-medium ${ok ? "text-green-300" : "text-red-300"}`}
        >
          GitHub — {label}
        </p>
        <p className="text-xs text-gray-400 font-mono">{ok ? path : error}</p>
      </div>
    </div>
  );
}

function DeleteProjectModal({ project, onClose }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(
        `/api/projects?project_id=${project.project_id}`,
        {
          method: "DELETE",
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete project");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["latest-sessions"] });
      toast.success(`Proyecto "${project.name}" eliminado`);
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const isConfirmed = confirm === project.project_id;

  return (
    <div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-[#1a1a1a] border border-red-500/20 rounded-2xl p-8 max-w-md w-full mx-4 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/10 rounded-xl">
              <Trash2 className="w-5 h-5 text-red-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Eliminar proyecto</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded-lg transition-colors text-gray-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-4 space-y-1">
          <p className="text-sm text-red-300 font-medium">
            ⚠️ Esta acción no se puede deshacer
          </p>
          <p className="text-xs text-gray-400">
            Se eliminarán el proyecto{" "}
            <span className="font-mono text-white">{project.project_id}</span> y{" "}
            <strong>todas sus sesiones</strong> de la base de datos.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-gray-300">
            Escribe{" "}
            <span className="font-mono text-red-400">{project.project_id}</span>{" "}
            para confirmar
          </label>
          <input
            type="text"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={project.project_id}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all font-mono text-sm"
            autoFocus
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => mutation.mutate()}
            disabled={!isConfirmed || mutation.isPending}
            className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {mutation.isPending ? (
              <>
                <div className="h-4 w-4 rounded-full border-2 border-white border-b-transparent" />{" "}
                Eliminando...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" /> Eliminar proyecto
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { data: user, loading } = useUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewProject, setShowNewProject] = useState(false);
  const [deleteProject, setDeleteProject] = useState(null); // project object to delete

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = "/account/signin";
    }
  }, [user, loading]);

  // Fetch projects dynamically from DB
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error("Failed to fetch projects");
      return res.json();
    },
    enabled: !!user,
  });

  const { data: recentSessions = [] } = useQuery({
    queryKey: ["recent-sessions"],
    queryFn: async () => {
      const res = await fetch("/api/sessions/recent?limit=2");
      if (!res.ok) throw new Error("Failed to fetch recent sessions");
      return res.json();
    },
    enabled: !!user,
  });

  const { data: latestSessions, isLoading } = useQuery({
    queryKey: ["latest-sessions"],
    queryFn: async () => {
      const res = await fetch("/api/sessions");
      if (!res.ok) throw new Error("Failed to fetch sessions");
      const allSessions = await res.json();
      const sessionsByProject = {};
      allSessions.forEach((session) => {
        if (
          !sessionsByProject[session.project] ||
          new Date(session.session_date) >
            new Date(sessionsByProject[session.project].session_date)
        ) {
          sessionsByProject[session.project] = session;
        }
      });
      return Object.values(sessionsByProject);
    },
    enabled: !!user,
  });

  if (loading || !user) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="h-12 w-12 rounded-full border-2 border-indigo-500 border-b-transparent" />
      </div>
    );
  }

  const filteredProjects = projects.filter((project) => {
    if (!searchQuery) return true;
    const session = latestSessions?.find(
      (s) => s.project === project.project_id,
    );
    const searchLower = searchQuery.toLowerCase();
    return (
      project.name.toLowerCase().includes(searchLower) ||
      session?.raw_chat?.toLowerCase().includes(searchLower) ||
      session?.summary?.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="space-y-12">
      <Toaster position="top-right" richColors theme="dark" />

      {showNewProject && (
        <NewProjectModal onClose={() => setShowNewProject(false)} />
      )}

      {deleteProject && (
        <DeleteProjectModal
          project={deleteProject}
          onClose={() => setDeleteProject(null)}
        />
      )}

      <header className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-500/20 rounded-xl">
            <Brain className="w-8 h-8 text-indigo-400" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            IA Memory
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowNewProject(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full transition-colors text-sm font-medium"
          >
            <PlusCircle className="w-4 h-4" />
            New Project
          </button>
          <a
            href="/settings"
            className="p-2 hover:bg-white/5 rounded-full transition-colors text-gray-400 hover:text-white"
          >
            <SettingsIcon className="w-6 h-6" />
          </a>
          <a
            href="/account/logout"
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </a>
        </div>
      </header>

      <div className="relative">
        <input
          type="text"
          placeholder="Search projects by name or content..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
        />
      </div>

      {/* ── Recientes ── */}
      {recentSessions.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest">
            Recientes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentSessions.map((session) => {
              const preview = session.summary
                ? session.summary.substring(0, 100) +
                  (session.summary.length > 100 ? "…" : "")
                : session.raw_chat
                  ? session.raw_chat.substring(0, 100) +
                    (session.raw_chat.length > 100 ? "…" : "")
                  : "Sin contenido";
              const dateStr = session.created_at
                ? format(new Date(session.created_at), "MMM d, yyyy · h:mm a")
                : session.session_date
                  ? format(new Date(session.session_date), "MMM d, yyyy")
                  : "";
              return (
                <div
                  key={session.id}
                  className={`bg-[#1a1a1a] border ${session.borderColor} rounded-2xl p-5 flex flex-col gap-3 hover:border-opacity-100 transition-all`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${session.bgColor} shrink-0`}
                    />
                    <span className="text-sm font-semibold text-white">
                      {session.project_name || session.project}
                    </span>
                    <span className="text-gray-600 text-xs ml-auto">
                      {dateStr}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm leading-relaxed line-clamp-2">
                    {preview}
                  </p>
                  <a
                    href={`/project/${session.project}?tab=history`}
                    className={`self-end flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg ${session.bgColor} text-white hover:brightness-110 transition-all`}
                  >
                    Continuar <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Projects grid ── */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filteredProjects.map((project) => {
          const session = latestSessions?.find(
            (s) => s.project === project.project_id,
          );
          const isProcessing = session?.status === "processing";
          const isFailed = session && isSessionFailed(session);
          const isReady = session?.status === "ready";
          const previewText =
            isReady && session.summary
              ? session.summary
              : session?.raw_chat?.substring(0, 80) +
                  (session?.raw_chat?.length > 80 ? "..." : "") || "";

          return (
            <div
              key={project.project_id}
              className={`bg-[#1a1a1a] border ${project.borderColor} rounded-2xl p-6 flex flex-col h-full hover:border-opacity-100 transition-all group`}
            >
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-xl font-bold text-white">{project.name}</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setDeleteProject(project);
                    }}
                    className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100"
                    title="Eliminar proyecto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className={`w-3 h-3 rounded-full ${project.bgColor}`} />
                </div>
              </div>

              {session ? (
                <div className="flex-1 space-y-4">
                  <div className="flex items-center gap-2 text-sm text-gray-400 flex-wrap">
                    <Calendar className="w-4 h-4" />
                    <span>
                      {format(new Date(session.session_date), "MMM d, yyyy")}
                    </span>
                    {isFailed ? (
                      <span className="px-2 py-0.5 bg-red-500/10 text-red-500 text-[10px] uppercase font-bold rounded border border-red-500/20">
                        Failed
                      </span>
                    ) : isProcessing ? (
                      <span className="px-2 py-0.5 bg-yellow-500/10 text-yellow-500 text-[10px] uppercase font-bold rounded border border-yellow-500/20">
                        Processing
                      </span>
                    ) : isReady ? (
                      <span className="px-2 py-0.5 bg-green-500/10 text-green-500 text-[10px] uppercase font-bold rounded border border-green-500/20">
                        Ready
                      </span>
                    ) : null}
                  </div>

                  <p className="text-gray-400 text-sm line-clamp-3 min-h-[60px]">
                    {previewText || "Processing..."}
                  </p>

                  {isReady && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Badge
                        icon={<CheckCircle2 className="w-3 h-3" />}
                        count={
                          Array.isArray(session.decisions)
                            ? session.decisions.length
                            : 0
                        }
                      />
                      <Badge
                        icon={<Clock className="w-3 h-3" />}
                        count={
                          Array.isArray(session.pending)
                            ? session.pending.length
                            : 0
                        }
                      />
                      <Badge
                        icon={<Package className="w-3 h-3" />}
                        count={
                          Array.isArray(session.artifacts)
                            ? session.artifacts.length
                            : 0
                        }
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-center items-center text-gray-500 py-8">
                  <p className="text-sm">No sessions yet</p>
                </div>
              )}

              <a
                href={`/project/${project.project_id}`}
                className={`mt-6 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all ${project.bgColor} text-white hover:brightness-110`}
              >
                Open
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>
            </div>
          );
        })}

        {/* Dashed "Add project" shortcut card */}
        <button
          onClick={() => setShowNewProject(true)}
          className="bg-transparent border border-dashed border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all text-gray-500 hover:text-indigo-400 min-h-[200px]"
        >
          <PlusCircle className="w-8 h-8" />
          <span className="text-sm font-medium">New Project</span>
        </button>
      </section>

      {isLoading && (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-b-transparent" />
        </div>
      )}
    </div>
  );
}

function Badge({ icon, count }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-white/5 rounded-md text-[10px] uppercase font-bold text-gray-400 border border-white/5">
      {icon}
      <span>{count}</span>
    </div>
  );
}
