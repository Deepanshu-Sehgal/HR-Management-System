"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { useSearchParams, useParams, useRouter } from "next/navigation";
import { useAppSelector } from "../../store/hooks";
import { selectAgentById } from "../../store/slices/agentsSlice";
import styles from "./AgentDetail.module.css";
import RunsPage from "../../runs/page";

import {
  AGENT_RUNS_LIMIT,
  useGetAgentQuery,
  useGetAgentRulesQuery,
  useGetRunsQuery,
  useToggleAgentPauseMutation,
  useDeleteAgentMutation,
  useRecheckAgentWebhookMutation,
  UserGithubApp,
  useGetUserGithubAppsQuery,
} from "../../store/apiSlice";
import { authFetch } from "../../utils/apiClient";
import { AgentHealthWarning } from "../../components/AgentHealth";
import { agentHealth, webhookReasonText } from "../../utils/agentHealth";
import { completedSetupLink, slugToStep } from "../../integrations/github/wizardStep";

import toast from "react-hot-toast";
import { GitHubDeletionNotice, showAgentDeletion } from "../../components/AgentDeletion";
import { Skeleton } from "../../components/ui/Skeleton";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  GitBranch,
  Pencil,
  UserRound,
  Database,
  Code2,
  MoreVertical,
  Pause,
  Play,
  Trash2,
  ExternalLink,
  Copy,
  Link2,
} from "lucide-react";

const IntegrationsPage = dynamic(() => import("../../integrations/page"), {
  loading: () => <Skeleton width="100%" height={120} radius={12} />,
});
const AgentRulesEditor = dynamic(() => import("../../rules/AgentRulesEditor"), {
  loading: () => <Skeleton width="100%" height={120} radius={12} />,
});

// lucide-react dropped brand marks (Github, Twitter, etc.) in newer versions,
// so the GitHub mark is a small inline SVG instead of a package import.
function GithubIcon({ size = 14, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} style={{ flexShrink: 0 }}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// ── Design tokens for this page's redesign ───────────────────────────────────
const INK = "#0f172a";
const MUTED = "#64748b";
const FAINT = "#94a3b8";
const LINE = "#e6e8ec";
const ACCENT = "#7c5cff"; // active tab / links
const SURFACE = "#ffffff";
const PAGE_BG = "#f7f8fa";

const infoLabelStyle: React.CSSProperties = {
  color: FAINT,
  marginBottom: "3px",
  whiteSpace: "nowrap",
};

const infoValueStyle: React.CSSProperties = {
  color: INK,
  display: "flex",
  alignItems: "center",
  gap: "6px",
  whiteSpace: "nowrap",
};

export default function AgentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const agentId = params?.agentId as string;
  const { currentUser } = useAppSelector((state) => state.auth);

  const tabParam = searchParams?.get("tab");
  const activeTab = tabParam === "integrations" || tabParam === "settings" ? tabParam : "runs";
  const stepParam = searchParams?.get("step");
  const [integrationsResetKey, setIntegrationsResetKey] = useState(0);

  // The agent route stays the same when switching tabs or opening a setup step.
  const replaceAgentTab = (tab: string, step?: number) => {
    const query = new URLSearchParams({ tab });
    if (step != null) query.set("step", String(step));
    window.history.replaceState(null, "", `?${query}`);
  };

  const resetIntegrationsToStart = () => {
    if (!stepParam) setIntegrationsResetKey((key) => key + 1);
    replaceAgentTab("integrations");
  };

  const goBackToAgents = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/agents");
    }
  };

  const { currentData: queryAgent, isLoading: agentLoading, isFetching: agentFetching } = useGetAgentQuery(agentId, { skip: !agentId });
  // Read status/health from the global agents store rather than this page's own
  // query cache alone. The store is upserted by EVERY agent fetch (this page's
  // getAgent, the agents list, the integrations tab), so when the wizard is
  // activated elsewhere and the list refetches, the freshly-"active" agent lands
  // here and the page re-renders — no more stale "not configured" while the
  // integrations tab already shows "active". Falls back to the query result until
  // the first fetch populates the store.
  const storeAgent = useAppSelector(selectAgentById(agentId));
  const agent = storeAgent ?? queryAgent;

  // Public/numeric id resolution. The route param may be either form. The URL
  // and links use the opaque public id (agt_...); the int-only wizard endpoints
  // behind the embedded Integrations/Rules children need the numeric id.
  const agentPublicId: string | undefined = (agent as any)?.public_id || (agentId?.startsWith("agt_") ? agentId : undefined);
  const numericId = String((agent as any)?.id ?? agentId);

  // Canonicalise /agents/3 → /agents/agt_xxx once the public id is known,
  // preserving the query string. Self-terminating.
  useEffect(() => {
    if (!agentPublicId) return;
    if (agentId === agentPublicId) return;
    const qs = searchParams?.toString();
    router.replace(`/agents/${agentPublicId}${qs ? `?${qs}` : ""}`, { scroll: false });
  }, [agentPublicId, agentId, searchParams, router]);

  // Inline "Copied" feedback (no toast) for the header Copy-link button and the
  // Agent ID copy button.
  const [linkCopied, setLinkCopied] = useState(false);
  const [idCopied, setIdCopied] = useState(false);
  const handleCopyAgentLink = () => {
    const idForLink = agentPublicId || numericId;
    if (!idForLink || typeof window === "undefined") return;
    navigator.clipboard?.writeText(`${window.location.origin}/agents/${idForLink}`).then(
      () => {
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      },
      (err) => console.error("Copy link failed:", err),
    );
  };
  const handleCopyAgentId = () => {
    const id = agentPublicId || numericId;
    if (!id || typeof window === "undefined") return;
    navigator.clipboard?.writeText(id).then(
      () => {
        setIdCopied(true);
        setTimeout(() => setIdCopied(false), 2000);
      },
      (err) => console.error("Copy id failed:", err),
    );
  };

  const runsAgentId = agentPublicId || numericId;
  const { runsCount, runsReady } = useGetRunsQuery(
    { agent_id: runsAgentId, limit: AGENT_RUNS_LIMIT },
    {
      skip: !agentId || activeTab !== "runs",
      selectFromResult: ({ currentData, isError }) => ({
        runsCount: Array.isArray(currentData) ? currentData.length : 0,
        runsReady: Array.isArray(currentData) || isError,
      }),
    },
  );
  // Start the default Settings section while its editor bundle is loading.
  // The editor subscribes to the same cached request.
  const { rulesReady } = useGetAgentRulesQuery(numericId, {
    skip: activeTab !== "settings" || agent?.id == null,
    selectFromResult: ({ currentData, isError }) => ({
      rulesReady: Array.isArray(currentData) || isError,
    }),
  });
  const primaryReady = Boolean(agent)
    && (activeTab !== "runs" || runsReady)
    && (activeTab !== "settings" || rulesReady);
  const conn = agent?.connection;
  const connectionMethod = String(conn?.method ?? conn?.connection_method ?? conn?.auth_type ?? "").toLowerCase();
  const isOAuth = connectionMethod === "oauth" || connectionMethod === "pat";

  // The saved connection can render immediately. Enrich it after the initial tab loads.
  const {
    data: githubAppsData,
    isLoading: githubAppsLoading,
  } = useGetUserGithubAppsQuery(undefined, {
    skip: !primaryReady || isOAuth || !conn?.installation_id,
    refetchOnMountOrArgChange: 60,
  });

  // Match the agent's linked installation to the live GitHub apps list
  const connectedApp = useMemo<UserGithubApp | null>(() => {
    const installationId = conn?.installation_id;
    if (!installationId || !githubAppsData?.apps) return null;
    return githubAppsData.apps.find((a) => String(a.installation_id) === String(installationId)) || null;
  }, [conn?.installation_id, githubAppsData]);

  const isAllRepos = (connectedApp?.repository_selection ?? conn?.repo_scope) === "all";
  const [installationRepoResult, setInstallationRepoResult] = useState<{ agentId: string; count: number | null } | null>(null);
  const needsInstallationCount = !isOAuth && isAllRepos && Boolean(conn?.installation_id);
  useEffect(() => {
    if (!primaryReady || !needsInstallationCount) return;
    const controller = new AbortController();
    const loadCount = async () => {
      let count: number | null = null;
      try {
        const res = await authFetch(`/api/agents/${numericId}/wizard/repos`, { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.repos)) count = data.repos.length;
        }
      } finally {
        if (!controller.signal.aborted) setInstallationRepoResult({ agentId: numericId, count });
      }
    };
    loadCount().catch(() => {});
    return () => controller.abort();
  }, [primaryReady, needsInstallationCount, numericId]);

  // GitHub serves an App installation's settings page at a different path
  // depending on who it's installed on. For a personal account it's
  // /settings/installations/<id>; for an Organization it lives under
  // /organizations/<org>/settings/installations/<id>. Using the personal path
  // for an org installation 404s — which is exactly what org-scoped agents hit
  // when clicking "edit GitHub access".
  const installationSettingsUrl = useMemo<string | null>(() => {
    if (!connectedApp?.installation_id) return null;
    const id = connectedApp.installation_id;
    const isOrg = (connectedApp.account_type || connectedApp.target_type || "").toLowerCase() === "organization";
    if (isOrg && connectedApp.account) {
      return `https://github.com/organizations/${encodeURIComponent(connectedApp.account)}/settings/installations/${id}`;
    }
    return `https://github.com/settings/installations/${id}`;
  }, [connectedApp]);

  const matchedConnection = useMemo(() => {
    return (
      connectedApp?.connections?.find((c: any) => String(c.agent_id) === String(agentId) || String(c.agent_id) === String(agent?.id)) ||
      null
    );
  }, [connectedApp, agentId, agent?.id]);

  const [toggleAgentPause] = useToggleAgentPauseMutation();
  const [deleteAgentMutation] = useDeleteAgentMutation();
  const [recheckWebhook, { isLoading: recheckingWebhook }] = useRecheckAgentWebhookMutation();
  const [inheritedCov, setInheritedCov] = useState({ enabled: true, minimum: 80 });
  const needsCoverageFallback = Boolean(queryAgent && !queryAgent.coverage_summary);
  useEffect(() => {
    if (!needsCoverageFallback) return;
    const controller = new AbortController();
    authFetch("/api/orgs/current", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (controller.signal.aborted || !data) return;
        setInheritedCov({
          enabled: data.coverage_gate_enabled ?? true,
          minimum: data.coverage_min_percent ?? 80,
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [needsCoverageFallback]);

  const coverage = useMemo(() => {
    if (queryAgent?.coverage_summary) return queryAgent.coverage_summary;
    const raw = agent?.config?.coverage_override;
    if (raw) {
      try {
        const override = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (override && override.mode !== "inherit") {
          return { enabled: override.enabled ?? true, minimum: override.min_percent ?? override.minimumCoverage ?? 80 };
        }
      } catch {
        // Fall through to the inherited settings if the stored override is invalid.
      }
    }
    return inheritedCov;
  }, [queryAgent?.coverage_summary, agent?.config?.coverage_override, inheritedCov]);

  async function recheckAgentWebhook() {
    try {
      const res: any = await recheckWebhook(agentId).unwrap();
      if (res?.webhook_healthy === true) {
        toast.success("Webhook is synced with GitHub.");
        return;
      }
      // The re-check SUCCEEDED (200) but the agent still isn't healthy. Without
      // feedback here the button looks broken — it spins, the banner doesn't
      // change, and nothing tells the user the check actually ran. A 200 with
      // healthy=false is a successful response (not an error), so an info toast
      // is consistent with the toast-on-success convention. For a removed App a
      // re-check can't restore it — point at Reconnect instead.
      const reason = String(res?.reason || "").toLowerCase();
      const msg =
        reason === "no_token"
          ? 'The GitHub App is still removed. Use "Reconnect App" to set up a new one.'
          : webhookReasonText(res?.reason) || "The webhook still isn't synced with GitHub.";
      toast(msg, { icon: "ℹ️", duration: 6000 });
    } catch (e) {
      // Genuine failure (network / server). Errors stay off the toast per
      // convention; the banner continues to reflect the last-known state.
      console.error("Webhook recheck failed:", e);
    }
  }

  // Auto-refresh wiring health when the page opens so a just-deleted GitHub App
  // is reflected right away — the daily cron would otherwise leave the agent
  // showing "Active" until it next runs. Fires once per agent and only when the
  // last check is stale (>60s), so tab switches / refetches don't hammer GitHub.
  const autoCheckedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!primaryReady || !agentId || !agent?.connection) return;
    if (autoCheckedRef.current === agentId) return;
    const checkedAt = agent.webhook_checked_at ? new Date(agent.webhook_checked_at).getTime() : 0;
    if (Date.now() - checkedAt < 60_000) {
      autoCheckedRef.current = agentId; // recent enough — trust it, don't re-hit GitHub
      return;
    }
    autoCheckedRef.current = agentId;
    recheckWebhook(agentId).catch(() => {
      /* health surfaces via the banner; errors go to console per convention */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryReady, agentId, agent?.connection, agent?.webhook_checked_at]);

  async function togglePause() {
    if (!agent) return;
    try {
      await toggleAgentPause({ agentId, status: agent.status }).unwrap();
    } catch (e) {}
  }

  async function deleteAgent() {
    setIsDeleting(true);
    try {
      const res = await deleteAgentMutation(agentId).unwrap();
      showAgentDeletion(res);
      setShowDeleteConfirm(false);
      router.push("/agents");
    } catch (e) {
      setShowDeleteConfirm(false);
    } finally {
      setIsDeleting(false);
    }
  }

  // `activeStatus` drives only the Pause/Resume control (a lifecycle action).
  // The badge shows the resolved HEALTH state, so an agent whose App was removed
  // reads "App removed" instead of a stale "Active".
  const activeStatus = agent?.status || "setup_incomplete";
  const health = agent ? agentHealth(agent) : null;

  // Kebab menu (Delete) + "More details" expand row
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  // Show ALL connected repos, not just the first one
  const connectedRepos: string[] =
    Array.isArray(agent?.connection?.repos) && agent.connection.repos.length > 0 ? agent.connection.repos : agent?.repo ? [agent.repo] : [];

  const installationCountLoaded = installationRepoResult?.agentId === numericId;
  const repoAccessCount = isAllRepos
    ? (installationCountLoaded ? installationRepoResult.count : null)
    : connectedRepos.length || null;
  const repoAccessPending = needsInstallationCount && !installationCountLoaded;
  const repoAccessScopeText = isAllRepos ? "All repositories" : "Selected Repos";

  const repoName = connectedRepos.length > 0 ? connectedRepos.join(", ") : "—";
  const appName = connectedApp?.app_name || connectedApp?.app_slug || (connectedApp ? `App #${connectedApp.app_id}` : "Not linked");

  // The GitHub-identity fields (App name, access, account type/login) are
  // enriched from the LIVE /user-apps lookup (connectedApp). That lookup can
  // legitimately come back empty — a just-deleted App whose key GitHub now
  // rejects, or a freshly-reconfigured install GitHub hasn't surfaced yet — and
  // when it does, every field used to collapse to "Not linked / — / Personal",
  // mislabeling even an org agent as Personal. Fall back to the agent's own
  // persisted connection row (app_slug/app_id/account_type/org_slug/repo_scope),
  // which is the source of truth for what the agent is CONFIGURED with; the live
  // data only layers richer detail (repo count, the editable-install link, the
  // App→connection link) on top when present.
  const hasAppConnection = !isOAuth && !!(conn && (conn.app_id || conn.app_slug || conn.installation_id));
  const appNameDisplay = connectedApp ? appName : conn?.app_slug || (conn?.app_id ? `App #${conn.app_id}` : null);
  const accountTypeDisplay =
    (connectedApp?.account_type || connectedApp?.target_type || conn?.account_type || "").toLowerCase() === "organization"
      ? "Organization"
      : "Personal";
  const githubAccountDisplay = connectedApp?.account || conn?.org_slug || "—";
  // Show the access label whenever we know the agent's repo scope locally — not
  // only when the live App resolved.
  const showAccess = !!connectedApp || hasAppConnection;

  // When the GitHub App has been removed from GitHub, the saved connection
  // values (repo / App name / access) no longer describe a live link: GitHub
  // has no API to restore the same App, so "Reconnect App" sets up a NEW one.
  // Render those fields as the agent's LAST-KNOWN config — dimmed, struck
  // through and not editable — instead of as a working connection, so the
  // detail row stops contradicting the "App removed" badge above it.
  const appRemoved = health?.state === "app_removed";
  // Normalize old setup links without remounting the wizard when the URL catches up.
  const showSummary = activeTab === "integrations" && completedSetupLink(
    agent?.connection?.wizard_stage, activeStatus, slugToStep(stepParam), appRemoved,
  );
  const requestedStep = showSummary ? "5" : stepParam;
  useEffect(() => {
    if (!showSummary) return;
    const url = new URL(window.location.href);
    url.searchParams.set("step", "5");
    window.history.replaceState(null, "", url);
  }, [showSummary, stepParam]);
  const staleValueStyle = appRemoved ? { color: FAINT, textDecoration: "line-through" as const } : {};

  return (
    <div style={{ minHeight: "100%", background: PAGE_BG }}>
      <div className="ad-container" style={{ maxWidth: "1180px", margin: "0 auto", padding: "24px 24px 40px" }}>
        {/* Breadcrumb */}
        <div
          className="text-body font-bold"
          style={{ display: "flex", alignItems: "center", gap: "6px", color: FAINT, marginBottom: "10px" }}
        >
          <button
            onClick={goBackToAgents}
            aria-label="Back to agents"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "none",
              background: "transparent",
              color: "#150c0c",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <ChevronLeft size={16} strokeWidth={2.5} />
          </button>
          <span className="text-body font-bold" style={{ cursor: "pointer" }} onClick={goBackToAgents}>
            Agents
          </span>
          <span>/</span>
          <span className="text-body font-bold" style={{ color: MUTED }}>
            {agentLoading ? "…" : agent?.name || "Agent"}
          </span>
        </div>

        {/* Header */}
        <div
          className="ad-header"
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: "18px",
          }}
        >
          <div className="ad-title-wrap" style={{ minWidth: 0 }}>
            <div className="ad-title-row" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <h1 className="text-h1 font-bold" style={{ margin: 0, color: INK, letterSpacing: "-0.01em" }}>
                {agentLoading ? <Skeleton width={140} height={26} radius={6} /> : agent?.name || "Agent"}
              </h1>
              {!agentLoading && health && (
                <span
                  className="text-badge font-bold"
                  title={health.detail}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "3px 10px 3px 8px",
                    borderRadius: "999px",
                    background: health.bg,
                    color: health.color,
                  }}
                >
                  <span
                    className="text-badge font-bold"
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: health.color,
                      display: "inline-block",
                    }}
                  />
                  {health.label}
                </span>
              )}
            </div>
          </div>

          <div className="ad-actions" style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <button
              className="text-body"
              onClick={handleCopyAgentLink}
              title="Copy a shareable link to this agent"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "10px",
                border: `1px solid ${LINE}`,
                background: SURFACE,
                color: INK,
                cursor: "pointer",
              }}
            >
              {linkCopied ? <CheckCircle2 size={14} /> : <Link2 size={14} />}
              {linkCopied ? "Copied" : "Copy link"}
            </button>
            <button
              className="text-body"
              onClick={togglePause}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "10px",
                border: `1px solid ${LINE}`,
                background: SURFACE,
                color: INK,
                cursor: "pointer",
              }}
            >
              {activeStatus === "paused" ? <Play size={14} /> : <Pause size={14} />}
              {activeStatus === "paused" ? "Resume" : "Pause"}
            </button>

            <div ref={menuRef} style={{ position: "relative" }}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More options"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "34px",
                  height: "34px",
                  borderRadius: "10px",
                  border: `1px solid ${LINE}`,
                  background: SURFACE,
                  color: MUTED,
                  cursor: "pointer",
                }}
              >
                <MoreVertical size={16} />
              </button>
              {menuOpen && (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "40px",
                    minWidth: "180px",
                    background: SURFACE,
                    border: `1px solid ${LINE}`,
                    borderRadius: "12px",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.10)",
                    padding: "6px",
                    zIndex: 20,
                  }}
                >
                  <button
                    className="text-body"
                    onClick={() => {
                      setMenuOpen(false);
                      setShowDeleteConfirm(true);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      color: "#dc2626",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.background = "#fef2f2")}
                    onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <Trash2 size={14} />
                    Delete agent
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {agent && (
          <div style={{ marginBottom: agent.webhook_healthy === false || health?.state === "app_removed" ? "12px" : 0 }}>
            <AgentHealthWarning agents={[agent]} defaultOpen />
          </div>
        )}
        {(agent?.webhook_healthy === false || health?.state === "app_removed") && (
          <div style={{ marginBottom: "16px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {health?.state === "app_removed" && (
              <button
                className="text-body font-bold"
                onClick={() => {
                  // The App was removed from GitHub and can't be re-attached, so
                  // send the user to the start of the connection flow (step 1,
                  // Method) to set up a new one — NOT the wizard summary (step 5),
                  // which for a still-"CONNECTED" agent only offers the destructive
                  // "Reset Connection" action. Mirrors the repo-edit pencil (step 4).
                  replaceAgentTab("integrations", 1);
                }}
                title="Set up a new GitHub App connection for this agent"
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "none",
                  background: ACCENT,
                  color: "#fff",
                  cursor: "pointer",
                }}
              >
                Reconnect App
              </button>
            )}
            <button
              className="text-body font-bold"
              onClick={recheckAgentWebhook}
              disabled={recheckingWebhook}
              title="Re-check whether the GitHub App and webhook are connected"
              style={{
                padding: "7px 12px",
                borderRadius: "8px",
                border: `1px solid ${LINE}`,
                background: SURFACE,
                color: INK,
                cursor: "pointer",
              }}
            >
              {recheckingWebhook ? "Checking…" : "Re-check"}
            </button>
          </div>
        )}

        {/* Info bar */}
        {agent && (
          <div
            style={{
              background: SURFACE,
              border: `1px solid ${LINE}`,
              borderRadius: "14px",
              marginBottom: "20px",
              overflow: "hidden",
            }}
          >
            <div
              className="ad-info-row"
              style={{
                display: "flex",
                alignItems: "center",
                padding: "14px 18px",
                gap: "10px",
                overflowX: "auto",
              }}
            >
              {/* Repository */}
              <div
                className="ad-info-item"
                style={{ flex: isOAuth ? "0 1 auto" : "2 1 160px", minWidth: 0, display: "flex", alignItems: "center", gap: "8px" }}
              >
                <GithubIcon size={16} color={FAINT} />
                <div style={{ minWidth: 0 }}>
                  <div className="text-body font-bold" s
