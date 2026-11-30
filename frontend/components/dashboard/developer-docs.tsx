"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen, KeyRound, Radio, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useWorkspace } from "@/components/dashboard/user-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Tabs } from "@/components/ui/tabs";
import { apiBaseUrl, buildSnippet, sampleResponse, snippetTabs, type SnippetLanguage } from "@/lib/integration-snippets";

const requestFields = [
  ["message", "string", "Required. The user's question (up to 20,000 characters)."],
  ["session_id", "string | null", "Optional. Returned by the previous call; continues the same conversation."],
  ["stream", "boolean", "Optional. true returns Server-Sent Events instead of a single JSON body."],
];

const streamEvents = [
  ["session", '{"session_id": "…"}', "Sent first. Store it for follow-up questions."],
  ["token", '{"text": "…"}', "A piece of the answer. Append in order."],
  ["usage", '{"total_tokens": 876, …}', "Estimated token usage."],
  ["citations", "[{index, document, page, snippet, link}]", "Sources for the [n] markers. Sent last."],
  ["error", '{"detail": "…"}', "Something failed; the stream ends."],
];

export function DeveloperDocs() {
  const { agents } = useWorkspace();
  const [agentId, setAgentId] = useState("");
  const [language, setLanguage] = useState<SnippetLanguage>("curl");
  const selected = agentId || agents[0]?.id || "YOUR_AGENT_ID";

  return (
    <>
      <PageHeader eyebrow="Build" title="API & developers" description="Connect any backend to your agents with a REST API, or add the website widget without writing server code." />

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: KeyRound, title: "1. Get a key", text: "Open an agent → Deploy → Generate API key." },
          { icon: BookOpen, title: "2. Call the API", text: "POST a message to /v1/agents/{id}/chat from your server." },
          { icon: Radio, title: "3. Stream (optional)", text: "Set stream: true to receive tokens as they're generated." },
        ].map(({ icon: Icon, title, text }) => (
          <Card key={title} className="p-5">
            <Icon className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Quickstart</h2>
          {agents.length > 0 && (
            <select value={selected} onChange={(event) => setAgentId(event.target.value)} className="focus-ring h-10 rounded-xl border border-input bg-card px-3 text-sm">
              {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
            </select>
          )}
        </div>
        <Tabs className="mt-4" value={language} onChange={setLanguage} items={snippetTabs.map(({ value, label }) => ({ value, label }))} />
        <CodeBlock className="mt-3" language={snippetTabs.find((tab) => tab.value === language)?.language} code={buildSnippet(language, selected)} />
        {agents.length > 0 && (
          <Button asChild variant="outline" className="mt-4">
            <Link href={`/dashboard/agents/${selected}/deploy`}>Generate a key for this agent <ArrowRight className="ml-2 size-4" /></Link>
          </Button>
        )}
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Endpoint</h2>
          <div className="mt-4 flex items-center gap-2 overflow-x-auto rounded-xl border bg-muted/40 px-3 py-2.5 font-mono text-sm">
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">POST</span>
            <span className="whitespace-nowrap">{apiBaseUrl()}/v1/agents/{"{agent_id}"}/chat</span>
          </div>
          <h3 className="mt-6 text-sm font-semibold">Headers</h3>
          <ul className="mt-2 space-y-1 font-mono text-xs text-muted-foreground">
            <li>Authorization: Bearer ark_live_…</li>
            <li>Content-Type: application/json</li>
            <li>Accept: text/event-stream <span className="font-sans">(streaming only)</span></li>
          </ul>
          <h3 className="mt-6 text-sm font-semibold">Body</h3>
          <div className="mt-2 overflow-hidden rounded-xl border text-sm">
            {requestFields.map(([name, type, text]) => (
              <div key={name} className="grid grid-cols-[110px_110px_1fr] gap-3 border-b px-4 py-2.5 last:border-0">
                <code className="font-mono text-xs font-semibold text-primary">{name}</code>
                <code className="font-mono text-xs text-muted-foreground">{type}</code>
                <span className="text-muted-foreground">{text}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Response</h2>
          <CodeBlock className="mt-4" language="json" code={sampleResponse} />
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <h2 className="text-lg font-semibold">Streaming events</h2>
        <p className="mt-1 text-sm text-muted-foreground">With <code>stream: true</code>, the response is <code>text/event-stream</code>. Each event has an <code>event:</code> name and a JSON <code>data:</code> line.</p>
        <div className="mt-4 overflow-x-auto rounded-xl border text-sm">
          {streamEvents.map(([name, data, text]) => (
            <div key={name} className="grid min-w-[640px] grid-cols-[100px_260px_1fr] gap-3 border-b px-4 py-2.5 last:border-0">
              <code className="font-mono text-xs font-semibold text-primary">{name}</code>
              <code className="font-mono text-xs text-muted-foreground">{data}</code>
              <span className="text-muted-foreground">{text}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6 flex gap-4 p-6">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-500" />
        <div className="text-sm leading-6 text-muted-foreground">
          <p className="font-semibold text-foreground">Security rules</p>
          <p>API keys are secrets: call the API only from your server. For browser and website use, embed the widget from the agent&apos;s Deploy tab — it issues short-lived sessions bound to your allowed domains. Keys are limited to about 60 requests per minute; responses include rate-limit headers.</p>
        </div>
      </Card>
    </>
  );
}
