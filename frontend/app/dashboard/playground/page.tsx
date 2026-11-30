"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, Bot, MessageSquare } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useWorkspace } from "@/components/dashboard/user-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function PlaygroundPickerPage() {
  const { agents, loading } = useWorkspace();
  const router = useRouter();

  useEffect(() => {
    if (!loading && agents.length === 1) router.replace(`/dashboard/agents/${agents[0].id}/playground`);
  }, [agents, loading, router]);

  return (
    <>
      <PageHeader eyebrow="Workspace" title="Playground" description="Choose an agent to chat with and test its answers before you deploy." />
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-32" />)}</div>
      ) : !agents.length ? (
        <Card className="px-6 py-16 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground"><MessageSquare className="size-6" /></span>
          <h2 className="mt-4 font-semibold">Create an agent first</h2>
          <p className="mt-1 text-sm text-muted-foreground">The playground needs an agent with at least one document.</p>
          <Button asChild className="mt-5"><Link href="/dashboard/agents/new">Create agent</Link></Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => (
            <Link key={agent.id} href={`/dashboard/agents/${agent.id}/playground`} className="group surface flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:border-primary/40">
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white"><Bot className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{agent.name}</p>
                <p className="truncate text-xs text-muted-foreground">{agent.llm_provider} · {agent.model}</p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
