"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Circle,
  Code2,
  Database,
  FileUp,
  KeyRound,
  MessageSquare,
  MessagesSquare,
  Plus,
} from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";
import { useWorkspace } from "@/components/dashboard/user-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type UsageSummary } from "@/lib/api/client";
import { formatDate } from "@/lib/format";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardOverview() {
  const { user, agents, loading } = useWorkspace();
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  useEffect(() => { api.usage().then(setUsage).catch(() => undefined); }, []);

  const firstAgent = agents[0];
  const agentPath = (suffix = "") => (firstAgent ? `/dashboard/agents/${firstAgent.id}${suffix}` : "/dashboard/agents/new");
  const checklist = [
    { done: agents.length > 0, label: "Create your first agent", href: "/dashboard/agents/new" },
    { done: (usage?.documents.ready ?? 0) > 0, label: "Upload a document and let it finish processing", href: agentPath("/documents") },
    { done: (usage?.messages ?? 0) > 0, label: "Ask a question in the playground", href: agentPath("/playground") },
    { done: (usage?.active_api_keys ?? 0) > 0, label: "Generate an API key or embed the widget", href: agentPath("/deploy") },
  ];
  const completed = checklist.filter((item) => item.done).length;
  const name = user?.full_name?.split(" ")[0] || user?.email?.split("@")[0];

  return (
    <>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{greeting()}{name ? "," : ""}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{name ? `${name} 👋` : "Welcome"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Here&apos;s what&apos;s happening across your workspace.</p>
        </div>
        <Button asChild><Link href="/dashboard/agents/new"><Plus className="mr-2 size-4" />New agent</Link></Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {usage ? (
          <>
            <StatCard label="Agents" value={usage.agents} icon={Bot} tone="violet" />
            <StatCard label="Ready documents" value={`${usage.documents.ready}/${usage.documents.total}`} icon={Database} tone="sky" />
            <StatCard label="Conversations" value={usage.chat_sessions} icon={MessagesSquare} tone="amber" />
            <StatCard label="Active API keys" value={usage.active_api_keys} icon={KeyRound} tone="emerald" />
          </>
        ) : (
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[134px]" />)
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Your agents</h2>
              <p className="text-xs text-muted-foreground">Jump straight into documents, playground, or deployment.</p>
            </div>
            <Link href="/dashboard/agents" className="text-sm font-medium text-primary hover:underline">View all</Link>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-14" />)}</div>
          ) : !agents.length ? (
            <div className="px-6 py-14 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground"><Bot className="size-6" /></span>
              <h3 className="mt-4 font-semibold">No agents yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">Create an agent and upload a document to get started.</p>
              <Button asChild className="mt-5"><Link href="/dashboard/agents/new">Create agent</Link></Button>
            </div>
          ) : (
            <div className="divide-y">
              {agents.slice(0, 6).map((agent) => (
                <div key={agent.id} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-muted/40">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 font-semibold text-white">{agent.name.slice(0, 1).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/dashboard/agents/${agent.id}`} className="block truncate font-medium hover:text-primary">{agent.name}</Link>
                    <p className="truncate text-xs text-muted-foreground">{agent.llm_provider} · {agent.model} · created {formatDate(agent.created_at)}</p>
                  </div>
                  <div className="hidden gap-1 sm:flex">
                    <Button asChild size="sm" variant="ghost"><Link href={`/dashboard/agents/${agent.id}/playground`}><MessageSquare className="mr-1.5 size-3.5" />Chat</Link></Button>
                    <Button asChild size="sm" variant="ghost"><Link href={`/dashboard/agents/${agent.id}/deploy`}><Code2 className="mr-1.5 size-3.5" />Deploy</Link></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Getting started</h2>
              <Badge tone={completed === checklist.length ? "success" : "primary"}>{completed}/{checklist.length}</Badge>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(completed / checklist.length) * 100}%` }} />
            </div>
            <ul className="mt-4 space-y-1">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="group flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition hover:bg-muted">
                    {item.done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : <Circle className="size-5 shrink-0 text-muted-foreground/50" />}
                    <span className={item.done ? "text-muted-foreground line-through" : ""}>{item.label}</span>
                    {!item.done && <ArrowRight className="ml-auto size-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" />}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold">Quick actions</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[
                { label: "Upload docs", icon: FileUp, href: agentPath("/documents") },
                { label: "Open playground", icon: MessageSquare, href: "/dashboard/playground" },
                { label: "API keys", icon: KeyRound, href: agentPath("/deploy") },
                { label: "API docs", icon: Code2, href: "/dashboard/developers" },
              ].map(({ label, icon: Icon, href }) => (
                <Link key={label} href={href} className="focus-ring flex flex-col gap-2 rounded-xl border p-3 text-sm font-medium transition hover:border-primary/40 hover:bg-accent/50">
                  <Icon className="size-4 text-primary" />{label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
