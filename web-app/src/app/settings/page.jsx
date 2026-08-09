import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Globe,
  Lock,
  Play,
  CheckCircle2,
  Github,
  AlertCircle,
  ExternalLink,
  Zap,
  RefreshCw,
  Link,
  Unlink,
  PenLine,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import useUser from "@/utils/useUser";

// Vault repository shown in the UI. Configure via .env (see .env.example).
const VAULT_OWNER = process.env.NEXT_PUBLIC_GITHUB_OWNER || "<github-owner>";
const VAULT_REPO = process.env.NEXT_PUBLIC_GITHUB_REPO || "<vault-repo>";

// ── Small helper: shows "Configurado ✓" badge + "Cambiar" button
function SecretField({ label, icon, isSet, editing, onEdit, children }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
        {icon}
        {label}
      </label>
      {isSet && !editing ? (
        <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl py-3 px-4">
          <span className="flex items-center gap-2 text-sm text-green-400 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Configurado
          </span>
          <button
            type="button"
            onClick={onEdit}
            className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            <PenLine className="w-3.5 h-3.5" /> Cambiar
          </button>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { data: user, loading } = useUser();
  const queryClient = useQueryClient();

  // ── Webhook (not sensitive — shown as plain text)
  const [webhookUrl, setWebhookUrl] = useState("");

  // ── Sensitive fields — only stored locally when user actively types
  const [appSecret, setAppSecret] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [linearApiKey, setLinearApiKey] = useState("");

  // ── Whether each key is already saved in DB
  const [appSecretSet, setAppSecretSet] = useState(false);
  const [githubTokenSet, setGithubTokenSet] = useState(false);
  const [linearApiKeySet, setLinearApiKeySet] = useState(false);

  // ── Whether user clicked "Cambiar" to reveal the input
  const [editingAppSecret, setEditingAppSecret] = useState(false);
  const [editingGithubToken, setEditingGithubToken] = useState(false);
  const [editingLinearKey, setEditingLinearKey] = useState(false);

  const [githubTestResult, setGithubTestResult] = useState(null);

  // ── Linear integration
  const [linearProjects, setLinearProjects] = useState([]);
  const [pairings, setPairings] = useState({});
  const [savingPairing, setSavingPairing] = useState({});

  useEffect(() => {
    if (!loading && !user) window.location.href = "/account/signin";
  }, [user, loading]);

  // ── Fetch settings — only returns booleans for sensitive fields
  const { isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      if (!res.ok) throw new Error("Failed to fetch settings");
      const data = await res.json();
      setWebhookUrl(data.webhook_url || "");
      setAppSecretSet(!!data.app_secret_set);
      setGithubTokenSet(!!data.github_token_set);
      setLinearApiKeySet(!!data.linear_api_key_set);
      return data;
    },
    enabled: !!user,
  });

  // ── Fetch projects for pairing table
  const { data: iaProjects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error("Failed to fetch projects");
      const data = await res.json();
      const initial = {};
      data.forEach((p) => {
        initial[p.project_id] = p.linear_project_id || "";
      });
      setPairings((prev) => ({ ...initial, ...prev }));
      return data;
    },
    enabled: !!user,
  });

  // ── Save configuration — only send fields that were explicitly changed
  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Configuración guardada");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      setGithubTestResult(null);
      // Reset editing states
      setEditingAppSecret(false);
      setEditingGithubToken(false);
      setEditingLinearKey(false);
      setAppSecret("");
      setGithubToken("");
      setLinearApiKey("");
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSave = (e) => {
    e.preventDefault();
    // Build payload — only include sensitive fields if user explicitly typed them
    const payload = { webhook_url: webhookUrl };
    if (editingAppSecret && appSecret) payload.app_secret = appSecret;
    if (editingGithubToken && githubToken) payload.github_token = githubToken;
    if (editingLinearKey && linearApiKey) payload.linear_api_key = linearApiKey;
    saveMutation.mutate(payload);
  };

  // ── Test webhook
  const testMutation = useMutation({
    mutationFn: async () => {
      if (!webhookUrl) throw new Error("Ingresa una Webhook URL primero");
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test: true,
          message: "Hello from IA Memory!",
          timestamp: new Date().toISOString(),
        }),
      });
      if (!res.ok) throw new Error(`Webhook failed: ${res.status}`);
      return true;
    },
    onSuccess: () => toast.success("Test payload sent!"),
    onError: (err) => toast.error(err.message),
  });

  // ── Test GitHub token
  const testGithubMutation = useMutation({
    mutationFn: async () => {
      const token = githubToken.trim();
      if (!token) throw new Error("Ingresa un token primero");
      const res = await fetch(
        `https://api.github.com/repos/${VAULT_OWNER}/${VAULT_REPO}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
        },
      );
      const data = await res.json();
      if (res.status === 401) throw new Error("Token inválido o expirado");
      if (res.status === 403)
        throw new Error("Token sin permisos — necesita scope 'repo'");
      if (res.status === 404) throw new Error("Repositorio no encontrado");
      if (!res.ok)
        throw new Error(data.message || `GitHub error ${res.status}`);
      if (!data.permissions?.push)
        throw new Error("El token no tiene permiso de escritura (push)");
      return { repoName: data.full_name, isPrivate: data.private };
    },
    onSuccess: (data) =>
      setGithubTestResult({
        ok: true,
        message: `Acceso confirmado a ${data.repoName}`,
      }),
    onError: (err) => setGithubTestResult({ ok: false, message: err.message }),
  });

  // ── Sync Linear projects
  const syncLinearMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/linear/projects");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to sync");
      return data.projects;
    },
    onSuccess: (projects) => {
      setLinearProjects(projects);
      toast.success(`${projects.length} proyectos sincronizados de Linear`);
    },
    onError: (err) => toast.error(err.message),
  });

  // ── Save a single project pairing
  const savePairing = async (project_id) => {
    setSavingPairing((prev) => ({ ...prev, [project_id]: true }));
    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id,
          linear_project_id: pairings[project_id] || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Pairing guardado");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPairing((prev) => ({ ...prev, [project_id]: false }));
    }
  };

  if (loading || !user) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="h-12 w-12 rounded-full border-2 border-indigo-500 border-b-transparent" />
      </div>
    );
  }

  const canSyncLinear =
    linearApiKeySet || (editingLinearKey && linearApiKey.trim());

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <Toaster position="top-right" richColors theme="dark" />

      <header className="flex items-center gap-4">
        <a
          href="/"
          className="p-2 hover:bg-white/5 rounded-full transition-colors text-gray-400"
        >
          <ArrowLeft className="w-6 h-6" />
        </a>
        <div>
          <h1 className="text-3xl font-bold text-white">Settings</h1>
          <p className="text-gray-400 text-sm">
            Configure external integrations
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-b-transparent" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* ── API Keys card ── */}
          <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl p-8 space-y-6">
            {/* Webhook URL — not sensitive */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-400" />
                n8n Webhook URL
              </label>
              <input
                type="url"
                placeholder="https://n8n.your-instance.com/webhook/..."
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
              />
              <p className="text-[11px] text-gray-500">
                This URL will receive session data for AI extraction.
              </p>
            </div>

            {/* App Secret */}
            <SecretField
              label="App Secret Key"
              icon={<Lock className="w-4 h-4 text-indigo-400" />}
              isSet={appSecretSet}
              editing={editingAppSecret}
              onEdit={() => setEditingAppSecret(true)}
            >
              <input
                type="password"
                placeholder="Optional security key"
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
              />
            </SecretField>

            {/* GitHub Token */}
            <SecretField
              label="GitHub Personal Access Token"
              icon={<Github className="w-4 h-4 text-indigo-400" />}
              isSet={githubTokenSet}
              editing={editingGithubToken}
              onEdit={() => setEditingGithubToken(true)}
            >
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    value={githubToken}
                    onChange={(e) => {
                      setGithubToken(e.target.value);
                      setGithubTestResult(null);
                    }}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => testGithubMutation.mutate()}
                    disabled={
                      testGithubMutation.isPending || !githubToken.trim()
                    }
                    className="px-4 py-3 bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 rounded-xl text-sm text-gray-300 font-medium transition-colors flex items-center gap-2"
                  >
                    {testGithubMutation.isPending ? (
                      <div className="h-4 w-4 rounded-full border-2 border-gray-400 border-b-transparent" />
                    ) : (
                      <Github className="w-4 h-4" />
                    )}
                    Test
                  </button>
                </div>
                {githubTestResult && (
                  <div
                    className={`flex items-start gap-2 p-3 rounded-xl border text-xs ${githubTestResult.ok ? "bg-green-500/10 border-green-500/20 text-green-300" : "bg-red-500/10 border-red-500/20 text-red-300"}`}
                  >
                    {githubTestResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{githubTestResult.message}</span>
                  </div>
                )}
                <p className="text-[11px] text-gray-500">
                  Necesita scope <code className="text-indigo-400">repo</code>{" "}
                  en la cuenta{" "}
                  <span className="font-mono text-gray-400">{VAULT_OWNER}</span>.
                </p>
              </div>
            </SecretField>

            {/* Linear API Key */}
            <SecretField
              label="Linear API Key"
              icon={<Zap className="w-4 h-4 text-indigo-400" />}
              isSet={linearApiKeySet}
              editing={editingLinearKey}
              onEdit={() => setEditingLinearKey(true)}
            >
              <div className="space-y-1">
                <input
                  type="password"
                  placeholder="lin_api_xxxxxxxxxxxxxxxxxxxx"
                  value={linearApiKey}
                  onChange={(e) => setLinearApiKey(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-mono text-sm"
                />
                <p className="text-[11px] text-gray-500">
                  Genera en{" "}
                  <a
                    href="https://linear.app/settings/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:underline"
                  >
                    linear.app/settings/api
                  </a>
                </p>
              </div>
            </SecretField>

            {/* Action buttons */}
            <div className="pt-4 flex flex-col sm:flex-row gap-4">
              <button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="flex-1 py-3 px-6 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2"
              >
                {saveMutation.isPending ? (
                  "Guardando..."
                ) : (
                  <>
                    <Save className="w-5 h-5" /> Save Configuration
                  </>
                )}
              </button>
              <button
                onClick={() => testMutation.mutate()}
                disabled={testMutation.isPending || !webhookUrl}
                className="py-3 px-6 bg-white/5 hover:bg-white/10 disabled:opacity-50 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 border border-white/10"
              >
                {testMutation.isPending ? (
                  "Testing..."
                ) : (
                  <>
                    <Play className="w-5 h-5" /> Test Webhook
                  </>
                )}
              </button>
            </div>
          </div>

          {/* ── Linear Integration card ── */}
          <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl p-8 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-indigo-400" /> Linear Integration
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Empareja cada proyecto de IA Memory con un proyecto de Linear.
                </p>
              </div>
              <button
                onClick={() => syncLinearMutation.mutate()}
                disabled={syncLinearMutation.isPending || !canSyncLinear}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-xl text-sm font-medium text-white transition-colors"
              >
                {syncLinearMutation.isPending ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white border-b-transparent" />{" "}
                    Sincronizando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" /> Sync Projects
                  </>
                )}
              </button>
            </div>

            {!canSyncLinear && (
              <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-xs text-yellow-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Guarda primero el Linear API Key para poder sincronizar
                proyectos.
              </div>
            )}

            {canSyncLinear &&
              linearProjects.length === 0 &&
              !syncLinearMutation.isPending && (
                <div className="text-center py-6 text-gray-600 text-sm border border-dashed border-white/10 rounded-xl">
                  Haz clic en{" "}
                  <strong className="text-gray-400">Sync Projects</strong> para
                  cargar los proyectos de Linear.
                </div>
              )}

            {linearProjects.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                {linearProjects.length} proyectos cargados desde Linear
              </div>
            )}

            {iaProjects.length > 0 && (
              <div className="space-y-2">
                <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-3 px-2 pb-1">
                  <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider">
                    IA Memory
                  </span>
                  <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider">
                    Linear Project
                  </span>
                  <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wider">
                    Estado
                  </span>
                  <span />
                </div>
                {iaProjects.map((project) => {
                  const currentPairing = pairings[project.project_id] || "";
                  const dbPairing = project.linear_project_id || "";
                  const pairedLinear = linearProjects.find(
                    (lp) => lp.id === dbPairing,
                  );
                  const isDirty = currentPairing !== dbPairing;
                  const isPaired = !!dbPairing;
                  return (
                    <div
                      key={project.project_id}
                      className="grid grid-cols-[1fr_1fr_auto_auto] gap-3 items-center p-3 bg-white/[0.02] border border-white/5 rounded-xl hover:border-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-2 h-2 rounded-full ${project.bgColor} shrink-0`}
                        />
                        <span className="text-sm font-medium text-white truncate">
                          {project.name}
                        </span>
                      </div>
                      <select
                        value={currentPairing}
                        onChange={(e) =>
                          setPairings((prev) => ({
                            ...prev,
                            [project.project_id]: e.target.value,
                          }))
                        }
                        className="w-full bg-white/5 border border-white/10 rounded-lg py-1.5 px-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                        style={{ colorScheme: "dark" }}
                      >
                        <option value="">— Sin emparejar —</option>
                        {linearProjects.map((lp) => (
                          <option key={lp.id} value={lp.id}>
                            {lp.name}
                          </option>
                        ))}
                        {dbPairing &&
                          !linearProjects.find((lp) => lp.id === dbPairing) && (
                            <option value={dbPairing}>
                              ID: {dbPairing.slice(0, 8)}… (sync para ver
                              nombre)
                            </option>
                          )}
                      </select>
                      <div className="flex items-center justify-center">
                        {isPaired && pairedLinear ? (
                          <span className="flex items-center gap-1 text-[11px] text-green-400 font-medium whitespace-nowrap">
                            <Link className="w-3 h-3" /> Emparejado
                          </span>
                        ) : isPaired ? (
                          <span className="flex items-center gap-1 text-[11px] text-yellow-500 font-medium whitespace-nowrap">
                            <Zap className="w-3 h-3" /> Sincroniza
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-gray-600 whitespace-nowrap">
                            <Unlink className="w-3 h-3" /> Sin par
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => savePairing(project.project_id)}
                        disabled={savingPairing[project.project_id] || !isDirty}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 rounded-lg text-xs font-medium text-white transition-colors whitespace-nowrap flex items-center gap-1.5"
                      >
                        {savingPairing[project.project_id] ? (
                          <div className="h-3 w-3 rounded-full border-2 border-white border-b-transparent" />
                        ) : (
                          <Save className="w-3 h-3" />
                        )}
                        Guardar
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Setup tip ── */}
          <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-indigo-400 mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Setup Tip
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              In n8n, create a Webhook node (POST) and map the fields to an AI
              model. Once processed, send the structured data back to:
              <code className="block mt-2 p-2 bg-black/30 rounded text-indigo-300 font-mono">
                [YOUR_APP_URL]/api/update-session
              </code>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
