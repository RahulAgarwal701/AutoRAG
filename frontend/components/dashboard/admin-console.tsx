"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  Database,
  KeyRound,
  Loader2,
  MessagesSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  Palette,
  Users,
} from "lucide-react";

import { BarChart } from "@/components/dashboard/bar-chart";
import { PageHeader } from "@/components/dashboard/page-header";
import { ThemeCards } from "@/components/dashboard/settings-panel";
import { StatCard } from "@/components/dashboard/stat-card";
import { useWorkspace } from "@/components/dashboard/user-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { api, type AdminOverview } from "@/lib/api/client";
import { formatDate } from "@/lib/format";

type Metric = "questions" | "signups" | "documents";
type SortKey = "created_at" | "last_login_at" | "questions" | "documents";

const metricColors: Record<Metric, string> = {
  questions: "hsl(var(--primary))",
  signups: "#0ea5e9",
  documents: "#10b981",
};

function shortDay(value: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${value}T00:00:00`));
}

function relative(value: string | null): string {
  if (!value) return "Never";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : formatDate(value);
}

export function AdminConsole() {
  const { user, loading: userLoading } = useWorkspace();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const [metric, setMetric] = useState<Metric>("questions");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("created_at");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await api.adminOverview(Number(days))); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load admin data"); }
    finally { setLoading(false); }
  }, [days]);

  useEffect(() => { if (user?.is_admin) void load(); }, [user?.is_admin, load]);

  const users = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    const filtered = data.users.filter((row) => !needle || row.email.toLowerCase().includes(needle) || (row.full_name ?? "").toLowerCase().includes(needle));
    return [...filtered].sort((a, b) => {
      if (sort === "questions" || sort === "documents") return b[sort] - a[sort];
      return new Date(b[sort] ?? 0).getTime() - new Date(a[sort] ?? 0).getTime();
    });
  }, [data, query, sort]);

  if (userLoading) return <div className="grid min-h-72 place-items-center"><Loader2 className="size-6 animate-spin text-primary" /></div>;
  if (!user?.is_admin) {
    return (
      <Card className="mx-auto mt-10 max-w-xl p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-600"><ShieldAlert className="size-6" /></span>
        <h1 className="mt-4 text-xl font-bold">Admin access required</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          This console is limited to operators. Add your email to the <code className="rounded bg-muted px-1.5 py-0.5">ADMIN_EMAILS</code> environment variable on the API server, redeploy, and sign in again.
        </p>
      </Card>
    );
  }

  const totals = data?.totals;
  const series = data?.daily.map((point) => ({ label: point.day, value: point[metric] })) ?? [];
  const seriesTotal = series.reduce((sum, point) => sum + point.value, 0);
  const providerTotal = Object.values(data?.providers ?? {}).reduce((sum, value) => sum + value, 0) || 1;

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Admin console"
        description="Who's using AutoRAG, how much, and how the platform is doing."
        action={
          <div className="flex items-center gap-2">
            <Tabs value={days} onChange={setDays} items={[{ value: "7", label: "7d" }, { value: "30", label: "30d" }, { value: "90", label: "90d" }]} />
            <Button variant="outline" size="icon" onClick={() => void load()} aria-label="Refresh" disabled={loading}>
              <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
            </Button>
          </div>
        }
      />
      {error && <p className="mb-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {totals ? (
          <>
            <StatCard label="Total users" value={totals.users} icon={Users} tone="violet" hint={`+${totals.new_users_7d} this week`} />
            <StatCard label="Active users (7d)" value={totals.active_users_7d} icon={Activity} tone="emerald" hint={`${Math.round((totals.active_users_7d / Math.max(totals.users, 1)) * 100)}% of users`} />
            <StatCard label="Questions asked" value={totals.questions} icon={MessagesSquare} tone="amber" hint={`${totals.questions_7d} this week`} />
            <StatCard label="Agents" value={totals.agents} icon={Bot} tone="sky" />
            <StatCard label="Documents" value={totals.documents} icon={Database} tone="sky" hint={`${totals.documents_ready} ready · ${totals.documents_failed} failed`} />
            <StatCard label="Indexed chunks" value={totals.indexed_chunks} icon={Database} tone="violet" />
            <StatCard label="Conversations" value={totals.chat_sessions} icon={MessagesSquare} tone="emerald" />
            <StatCard label="Active API keys" value={totals.active_api_keys} icon={KeyRound} tone="rose" />
          </>
        ) : (
          Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-[134px]" />)
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Activity</h2>
              <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{seriesTotal.toLocaleString()}</span> {metric} in the last {days} days</p>
            </div>
            <Tabs value={metric} onChange={setMetric} items={[{ value: "questions", label: "Questions" }, { value: "signups", label: "Sign-ups" }, { value: "documents", label: "Uploads" }]} />
          </div>
          <div className="mt-6">{data ? <BarChart data={series} color={metricColors[metric]} formatLabel={shortDay} /> : <Skeleton className="h-[200px]" />}</div>
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold">Model providers</h2>
          <p className="text-sm text-muted-foreground">Agents by answer provider</p>
          <div className="mt-5 space-y-4">
            {Object.entries(data?.providers ?? {}).sort((a, b) => b[1] - a[1]).map(([provider, count]) => (
              <div key={provider}>
                <div className="flex justify-between text-sm"><span className="font-medium capitalize">{provider}</span><span className="tabular-nums text-muted-foreground">{count}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(count / providerTotal) * 100}%` }} /></div>
              </div>
            ))}
            {data && !Object.keys(data.providers).length && <p className="text-sm text-muted-foreground">No agents yet.</p>}
          </div>
          {totals && (
            <div className="mt-6 rounded-xl bg-muted/50 p-4 text-sm">
              <p className="font-medium">Document health</p>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
                <span className="bg-emerald-500" style={{ width: `${(totals.documents_ready / Math.max(totals.documents, 1)) * 100}%` }} />
                <span className="bg-rose-500" style={{ width: `${(totals.documents_failed / Math.max(totals.documents, 1)) * 100}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{totals.documents_ready} ready · {totals.documents_failed} failed · {totals.documents - totals.documents_ready - totals.documents_failed} in progress</p>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-semibold">Users</h2>
            <p className="text-xs text-muted-foreground">Most recent {data?.users.length ?? 0} accounts</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search email or name" className="h-10 pl-9 sm:w-64" />
            </div>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="focus-ring h-10 rounded-xl border border-input bg-card px-3 text-sm">
              <option value="created_at">Newest first</option>
              <option value="last_login_at">Recently active</option>
              <option value="questions">Most questions</option>
              <option value="documents">Most documents</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-3 py-3 font-medium">Sign-in</th>
                <th className="px-3 py-3 text-right font-medium">Agents</th>
                <th className="px-3 py-3 text-right font-medium">Docs</th>
                <th className="px-3 py-3 text-right font-medium">Questions</th>
                <th className="px-3 py-3 font-medium">Last active</th>
                <th className="px-5 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.map((row) => (
                <tr key={row.id} className="transition hover:bg-muted/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={row.full_name} email={row.email} className="size-8" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{row.full_name || row.email.split("@")[0]} {row.is_admin && <Badge tone="success" className="ml-1 py-0.5">Admin</Badge>}</p>
                        <p className="truncate text-xs text-muted-foreground">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3"><Badge tone={row.auth_provider.includes("google") ? "primary" : "neutral"}>{row.auth_provider === "password" ? "Email" : row.auth_provider === "google" ? "Google" : "Both"}</Badge></td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.agents}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.documents}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.questions}</td>
                  <td className="px-3 py-3 text-muted-foreground">{relative(row.last_login_at)}</td>
                  <td className="px-5 py-3 text-muted-foreground">{formatDate(row.created_at)}</td>
                </tr>
              ))}
              {data && !users.length && <tr><td colSpan={7} className="px-5 py-10 text-center text-muted-foreground">No users match “{query}”.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <div className="border-b px-5 py-4"><h2 className="font-semibold">Top agents</h2><p className="text-xs text-muted-foreground">By questions answered</p></div>
          <div className="divide-y">
            {data?.top_agents.map((agent, index) => (
              <div key={agent.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                <span className="w-5 text-center font-semibold text-muted-foreground">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{agent.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{agent.owner_email} · {agent.llm_provider} / {agent.model}</p>
                </div>
                <span className="tabular-nums text-muted-foreground">{agent.documents} docs</span>
                <Badge tone="primary">{agent.questions} questions</Badge>
              </div>
            ))}
            {data && !data.top_agents.length && <p className="px-5 py-10 text-center text-sm text-muted-foreground">No agents yet.</p>}
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-2"><Palette className="size-4 text-primary" /><h2 className="font-semibold">Appearance</h2></div>
          <p className="mt-1 text-sm text-muted-foreground">Theme for this browser.</p>
          <div className="mt-4"><ThemeCards /></div>
          {data && <p className="mt-5 text-xs text-muted-foreground">Data generated {formatDate(data.generated_at)}</p>}
        </Card>
      </div>
    </>
  );
}
