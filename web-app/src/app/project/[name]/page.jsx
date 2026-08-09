import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  History,
  PlusCircle,
  Copy,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Package,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Trash2,
  RotateCcw,
  Zap,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { toast, Toaster } from "sonner";
import useUser from "@/utils/useUser";

function isSessionFailed(session) {
  if (session.status !== "processing") return false;
  const createdAt = new Date(session.created_at);
  const now = new Date();
  const diffMinutes = (now - createdAt) / 1000 / 60;
  return diffMinutes > 30;
}

export default function ProjectPage({ params: { name } }) {
  const { data: user, loading } = useUser();
  const [activeTab, setActiveTab] = useState("new");
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = "/account/signin";
    }
  }, [user, loading]);

  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error("Failed to fetch projects");
      return res.json();
    },
    enabled: !!user,
  });

  const project = projects.find((p) => p.project_id === name);

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["sessions", name],
    queryFn: async () => {
      const res = await fetch(`/api/sessions?project=${name}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!user,
  });

  if (loading || !user || projectsLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="h-12 w-12 rounded-full border-2 border-indigo-500 border-b-transparent" />
      </div>
    );
  }

  if (!project)
    return (
      <div className="text-center py-20 text-gray-400">Project not found</div>
    );

  return (
    <div className="space-y-8">
      <Toaster position="top-right" richColors theme="dark" />

      <header className="flex items-center gap-4">
        <a
          href="/"
          className="p-2 hover:bg-white/5 rounded-full transition-colors text-gray-400"
        >
          <ArrowLeft className="w-6 h-6" />
        </a>
        <div>
          <h1 className="text-3xl font-bold text-white">{project.name}</h1>
          <p className="text-gray-400 text-sm">Session Management</p>
        </div>
      </header>

      <div className="flex border-b border-white/10 overflow-x-auto">
        <TabButton
          active={activeTab === "new"}
          onClick={() => setActiveTab("new")}
          icon={<PlusCircle className="w-4 h-4" />}
          label="New Session"
          project={project}
        />
        <TabButton
          active={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          icon={<History className="w-4 h-4" />}
          label="History"
          project={project}
        />
        <TabButton
          active={activeTab === "copy"}
          onClick={() => setActiveTab("copy")}
          icon={<Copy className="w-4 h-4" />}
          label="Copy Context"
          project={project}
        />
        <TabButton
          active={activeTab === "raw"}
          onClick={() => setActiveTab("raw")}
          icon={<FileText className="w-4 h-4" />}
          label="Raw Chats"
          project={project}
        />
        <TabButton
          active={activeTab === "linear"}
          onClick={() => setActiveTab("linear")}
          icon={<Zap className="w-4 h-4" />}
          label="Linear"
          project={project}
        />
      </div>

      <main className="min-h-[500px]">
        {activeTab === "new" && (
          <NewSessionTab
            name={name}
            project={project}
            onSuccess={() => setActiveTab("history")}
          />
        )}
        {activeTab === "history" && (
          <HistoryTab
            sessions={sessions}
            isLoading={isLoading}
            project={project}
          />
        )}
        {activeTab === "copy" && (
          <CopyContextTab sessions={sessions} project={project} />
        )}
        {activeTab === "raw" && (
          <RawChatsTab
            sessions={sessions}
            isLoading={isLoading}
            project={project}
          />
        )}
        {activeTab === "linear" && (
          <LinearTab name={name} project={project} sessions={sessions} />
        )}
      </main>
    </div>
  );
}

// ─── TabButton ────────────────────────────────────────────────────────────────

function TabButton({ active, onClick, icon, label, project }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all relative whitespace-nowrap ${
        active ? "text-white" : "text-gray-400 hover:text-gray-200"
      }`}
    >
      {icon}
      {label}
      {active && (
        <div
          className={`absolute bottom-0 left-0 right-0 h-0.5 ${project.bgColor}`}
        />
      )}
    </button>
  );
}

// ─── NewSessionTab ────────────────────────────────────────────────────────────

function NewSessionTab({ name, project, onSuccess }) {
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [time, setTime] = useState(format(new Date(), "HH:mm"));
  const [chat, setChat] = useState("");
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (data) => {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to save session");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Session saved! Processing with AI...");
      queryClient.invalidateQueries({ queryKey: ["sessions", name] });
      setChat("");
      onSuccess();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!chat.trim()) return toast.error("Please paste the chat content");
    mutation.mutate({
      project: name,
      session_date: date,
      session_time: time,
      raw_chat: chat,
    });
  };

  return (
    <div className="max-w-4xl mx-auto bg-[#1a1a1a] rounded-2xl p-8 border border-white/5 space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">
            Session Date
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-opacity-50 transition-all"
              style={{ colorScheme: "dark" }}
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">
            Session Time
          </label>
          <div className="relative">
            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-opacity-50 transition-all"
              style={{ colorScheme: "dark" }}
            />
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-300">
          Chat Content
        </label>
        <textarea
          placeholder="Paste your full Claude.ai chat here..."
          value={chat}
          onChange={(e) => setChat(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-opacity-50 min-h-[400px] resize-y"
        />
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <ExternalLink className="w-3 h-3" />
          <span>
            Tip: Copy the entire chat from Claude to preserve context.
          </span>
        </div>
      </div>
      <button
        onClick={handleSubmit}
        disabled={mutation.isPending}
        className={`w-full py-4 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${
          mutation.isPending
            ? "bg-gray-700 cursor-not-allowed"
            : `${project.bgColor} hover:brightness-110`
        }`}
      >
        {mutation.isPending ? (
          <>
            <div className="h-4 w-4 rounded-full border-2 border-white border-b-transparent" />{" "}
            Processing with AI...
          </>
        ) : (
          <>
            Save & Process <PlusCircle className="w-5 h-5" />
          </>
        )}
      </button>
    </div>
  );
}

// ─── HistoryTab ───────────────────────────────────────────────────────────────

function HistoryTab({ sessions, isLoading, project }) {
  const [searchQuery, setSearchQuery] = useState("");

  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-b-transparent" />
      </div>
    );
  if (!sessions?.length)
    return (
      <div className="text-center py-20 text-gray-500">
        No sessions recorded for this project yet.
      </div>
    );

  const filteredSessions = sessions.filter((session) => {
    const searchLower = searchQuery.toLowerCase();
    return (
      session.raw_chat?.toLowerCase().includes(searchLower) ||
      session.summary?.toLowerCase().includes(searchLower) ||
      session.id.toString().includes(searchQuery)
    );
  });

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <input
        type="text"
        placeholder="Search sessions by ID, content, or summary..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
      />
      {filteredSessions.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          No sessions match your search.
        </div>
      ) : (
        filteredSessions.map((session) => (
          <SessionCard key={session.id} session={session} project={project} />
        ))
      )}
    </div>
  );
}

// ─── SessionCard ──────────────────────────────────────────────────────────────

function SessionCard({ session, project }) {
  const [expanded, setExpanded] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const queryClient = useQueryClient();
  const isFailed = isSessionFailed(session);

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/sessions?id=${session.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Session deleted");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
      setShowDeleteConfirm(false);
    },
    onError: () => toast.error("Failed to delete session"),
  });

  const retryMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/sessions/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id }),
      });
      if (!res.ok) throw new Error("Failed to retry");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Retrying session...");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: () => toast.error("Failed to retry session"),
  });

  const firstLine = session.raw_chat?.split("\n")[0] || "No content";
  const subtitle =
    firstLine.length > 80 ? firstLine.substring(0, 80) + "..." : firstLine;
  const actualStatus = isFailed ? "failed" : session.status;
  const iconColor =
    actualStatus === "ready"
      ? "text-green-500"
      : actualStatus === "failed"
        ? "text-red-500"
        : "text-yellow-500";
  const badgeBg =
    actualStatus === "ready"
      ? "bg-green-500/20 border-green-500/30"
      : "bg-indigo-500/20 border-indigo-500/30";
  const badgeText =
    actualStatus === "ready" ? "text-green-300" : "text-indigo-300";

  return (
    <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl overflow-hidden hover:border-white/10 transition-colors">
      <div
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left p-6 flex justify-between items-start cursor-pointer"
      >
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-3 py-1 ${badgeBg} ${badgeText} text-sm font-bold rounded-lg border`}
            >
              #{session.id}
            </span>
            <span className="text-lg font-bold text-white">
              {format(new Date(session.session_date), "EEEE, MMM d, yyyy")}
              {session.created_at && (
                <> · {format(new Date(session.created_at), "h:mm a")}</>
              )}
            </span>
          </div>
          <p className="text-gray-400 text-sm leading-relaxed">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 ml-4">
          <button
            onClick={(e) => {
              e.stopPropagation();
              retryMutation.mutate();
            }}
            disabled={retryMutation.isPending}
            className={`p-2 hover:bg-white/10 rounded-lg transition-colors ${iconColor}`}
            title="Retry processing"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowDeleteConfirm(true);
            }}
            className="p-2 hover:bg-red-500/10 rounded-lg transition-colors text-red-500"
            title="Delete session"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {expanded ? (
            <ChevronUp className="w-5 h-5 text-gray-500" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-500" />
          )}
        </div>
      </div>

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-8 max-w-md w-full mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-white mb-4">
              Delete this session?
            </h3>
            <p className="text-gray-400 mb-6">
              This action cannot be undone. The session and all its data will be
              permanently deleted.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {expanded && (
        <div className="px-6 pb-6 pt-2 border-t border-white/5 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ListSection
              title="Decisions"
              items={session.decisions}
              icon={<CheckCircle2 className="w-4 h-4 text-green-400" />}
            />
            <ListSection
              title="Pending"
              items={session.pending}
              icon={<Clock className="w-4 h-4 text-yellow-400" />}
            />
            <ListSection
              title="Artifacts"
              items={session.artifacts}
              icon={<Package className="w-4 h-4 text-blue-400" />}
            />
            <ListSection
              title="Errors"
              items={session.errors}
              icon={<AlertCircle className="w-4 h-4 text-red-400" />}
            />
          </div>
          {session.continue_at && (
            <div className="bg-white/5 rounded-xl p-4 border border-white/5">
              <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">
                Continue at:
              </h4>
              <p className="text-white text-sm">📌 {session.continue_at}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ListSection({ title, items, icon }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2">
        {icon}
        {title}
      </h4>
      <ul className="space-y-2">
        {items.map((item, idx) => (
          <li key={idx} className="text-sm text-gray-300 flex gap-2">
            <span className="text-gray-600 mt-1.5">•</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── RawChatsTab ──────────────────────────────────────────────────────────────

function RawChatsTab({ sessions, isLoading, project }) {
  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-b-transparent" />
      </div>
    );
  if (!sessions?.length)
    return (
      <div className="text-center py-20 text-gray-500">
        No sessions recorded for this project yet.
      </div>
    );
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {sessions.map((session) => (
        <RawChatCard key={session.id} session={session} project={project} />
      ))}
    </div>
  );
}

function RawChatCard({ session, project }) {
  const handleCopy = () => {
    navigator.clipboard.writeText(session.raw_chat);
    toast.success("Raw chat copied to clipboard!");
  };
  return (
    <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-white/5 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 text-sm font-bold rounded-lg border border-indigo-500/30">
            #{session.id}
          </span>
          <h3 className="text-lg font-bold text-white">
            {format(new Date(session.session_date), "EEEE, MMM d, yyyy")}
            {session.created_at && (
              <> · {format(new Date(session.created_at), "h:mm a")}</>
            )}
          </h3>
        </div>
        <button
          onClick={handleCopy}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-white transition-all ${project.bgColor} hover:brightness-110`}
        >
          <Copy className="w-4 h-4" />📋 Copy
        </button>
      </div>
      <div className="p-6">
        <div className="bg-black/40 border border-white/10 rounded-xl p-4 max-h-[500px] overflow-y-auto">
          <pre className="text-sm text-gray-300 font-mono whitespace-pre-wrap break-words">
            {session.raw_chat}
          </pre>
        </div>
      </div>
    </div>
  );
}

// ─── CopyContextTab ───────────────────────────────────────────────────────────

function CopyContextTab({ sessions, project }) {
  const sessionsWithSummaries =
    sessions
      ?.filter((s) => s.summary)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) || [];
  if (!sessionsWithSummaries.length)
    return (
      <div className="text-center py-20 text-gray-500">
        No session summaries available yet.
      </div>
    );

  const contextBlock = sessionsWithSummaries
    .map((session) => {
      const dateStr = format(
        new Date(session.session_date),
        "EEEE, MMM d, yyyy",
      );
      const timeStr = session.created_at
        ? format(new Date(session.created_at), "h:mm a")
        : "";
      return `**#${session.id} · ${dateStr}${timeStr ? ` · ${timeStr}` : ""}**\n${session.summary}`;
    })
    .join("\n\n---\n\n");

  const handleCopy = () => {
    navigator.clipboard.writeText(contextBlock);
    toast.success("All summaries copied to clipboard!");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl p-8 space-y-6">
        {sessionsWithSummaries.map((session, index) => {
          const dateStr = format(
            new Date(session.session_date),
            "EEEE, MMM d, yyyy",
          );
          const timeStr = session.created_at
            ? format(new Date(session.created_at), "h:mm a")
            : "";
          return (
            <div key={session.id}>
              {index > 0 && <div className="border-t border-white/10 my-6" />}
              <div className="space-y-2">
                <div className="text-white font-bold">
                  #{session.id} · {dateStr}
                  {timeStr ? ` · ${timeStr}` : ""}
                </div>
                <div className="text-gray-300 text-sm leading-relaxed">
                  {session.summary}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <button
        onClick={handleCopy}
        className={`w-full py-5 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-3 text-lg ${project.bgColor} hover:brightness-110 shadow-lg`}
      >
        <Copy className="w-6 h-6" />📋 Copy All Summaries
      </button>
      <p className="text-center text-gray-500 text-sm">
        Copies all session summaries in chronological order. Paste at the start
        of your Claude.ai chat for full context.
      </p>
    </div>
  );
}

// ─── LinearTab ────────────────────────────────────────────────────────────────

const PRIORITY_LABELS = {
  0: { label: "No priority", dot: "bg-gray-500" },
  1: { label: "Urgent", dot: "bg-red-500" },
  2: { label: "High", dot: "bg-orange-500" },
  3: { label: "Medium", dot: "bg-yellow-500" },
  4: { label: "Low", dot: "bg-blue-500" },
};

const FILTERS = ["All", "Todo", "In Progress", "Done"];

function LinearTab({ name, project, sessions }) {
  const [filter, setFilter] = useState("All");

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["linear-issues", name],
    queryFn: async () => {
      const res = await fetch(`/api/linear/issues?project_id=${name}`);
      const json = await res.json();
      if (!res.ok)
        throw new Error(json.error || "Failed to fetch Linear issues");
      return json;
    },
    staleTime: 60_000,
  });

  const issues = data?.issues || [];

  const filtered = issues.filter((issue) => {
    if (filter === "All") return true;
    const stateName = issue.state?.name?.toLowerCase() || "";
    if (filter === "Todo")
      return stateName.includes("todo") || stateName.includes("backlog");
    if (filter === "In Progress")
      return stateName.includes("progress") || stateName.includes("started");
    if (filter === "Done")
      return (
        stateName.includes("done") ||
        stateName.includes("completed") ||
        stateName.includes("cancelled")
      );
    return true;
  });

  const lastReadySession = sessions
    ?.filter((s) => s.status === "ready" && s.summary)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* ── Issues section ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Zap className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">Linear Issues</h2>
            {issues.length > 0 && (
              <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 text-xs font-bold rounded-full border border-indigo-500/30">
                {issues.length}
              </span>
            )}
          </div>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm text-gray-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isFetching ? "Cargando..." : "Refresh"}
          </button>
        </div>

        {/* Filter pills */}
        <div className="flex gap-2 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? `${project.bgColor} text-white`
                  : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-b-transparent" />
          </div>
        ) : error ? (
          error.message.includes("emparejado") ? (
            <div className="flex items-start gap-3 p-5 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <Zap className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="text-sm font-medium text-yellow-300">
                  Este proyecto no está emparejado con Linear
                </p>
                <p className="text-xs text-gray-400">
                  Ve a Settings → Linear Integration, sincroniza los proyectos y
                  selecciona cuál corresponde a este proyecto.
                </p>
                <a
                  href="/settings"
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Ir a Settings →
                </a>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-300">
                  Error al cargar Linear
                </p>
                <p className="text-xs text-gray-400 mt-1">{error.message}</p>
                {error.message.includes("API key") && (
                  <a
                    href="/settings"
                    className="text-xs text-indigo-400 hover:underline mt-1 block"
                  >
                    → Configurar Linear API Key en Settings
                  </a>
                )}
              </div>
            </div>
          )
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <Zap className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="text-sm">
              {issues.length === 0
                ? "No se encontraron issues en Linear para este proyecto."
                : "No hay issues en esta categoría."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((issue) => {
              const priority =
                PRIORITY_LABELS[issue.priority] || PRIORITY_LABELS[0];
              const rawColor = issue.state?.color || "#6b7280";
              const stateColor = rawColor.startsWith("#")
                ? rawColor
                : `#${rawColor}`;
              return (
                <div
                  key={issue.id}
                  className="bg-[#1a1a1a] border border-white/5 rounded-xl p-4 hover:border-white/10 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full shrink-0 mt-1.5 border-2"
                        style={{
                          borderColor: stateColor,
                          backgroundColor: `${stateColor}33`,
                        }}
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className="text-sm font-medium text-white leading-snug">
                          {issue.title}
                        </p>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span
                            className="px-2 py-0.5 rounded text-[11px] font-medium"
                            style={{
                              backgroundColor: `${stateColor}22`,
                              color: stateColor,
                            }}
                          >
                            {issue.state?.name || "Unknown"}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-gray-500">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${priority.dot}`}
                            />
                            {priority.label}
                          </span>
                          {issue.assignee && (
                            <span className="text-[11px] text-gray-500">
                              👤 {issue.assignee.name}
                            </span>
                          )}
                          <span className="text-[11px] text-gray-600">
                            {format(new Date(issue.updatedAt), "MMM d")}
                          </span>
                        </div>
                      </div>
                    </div>
                    <a
                      href={issue.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 p-1.5 hover:bg-white/10 rounded-lg transition-colors text-gray-500 hover:text-white"
                      title="Open in Linear"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Last Memory Snapshot ── */}
      {lastReadySession && (
        <div className="border-t border-white/5 pt-8 space-y-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">
              Last Memory Snapshot
            </h2>
            <span className="text-xs text-gray-500 ml-auto">
              {format(
                new Date(lastReadySession.created_at),
                "MMM d, yyyy · h:mm a",
              )}
            </span>
          </div>
          <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl p-6 space-y-4">
            <p className="text-gray-300 text-sm leading-relaxed">
              {lastReadySession.summary}
            </p>
            {Array.isArray(lastReadySession.pending) &&
              lastReadySession.pending.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/5">
                  <p className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2">
                    <Clock className="w-3 h-3 text-yellow-400" /> Pendientes
                  </p>
                  <ul className="space-y-1">
                    {lastReadySession.pending.map((item, i) => (
                      <li key={i} className="text-sm text-gray-400 flex gap-2">
                        <span className="text-yellow-600 shrink-0">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
