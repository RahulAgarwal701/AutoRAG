"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useWorkspace } from "@/components/dashboard/user-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api, type Agent } from "@/lib/api/client";

const providers = {
  gemini: { label: "Google Gemini", model: "gemini-3.5-flash-lite" },
  openai: { label: "OpenAI", model: "gpt-4o-mini" },
  claude: { label: "Anthropic Claude", model: "claude-3-5-haiku-latest" },
  grok: { label: "xAI Grok", model: "grok-4.7" },
} as const;
type Provider = keyof typeof providers;

export function AgentSettings({ agentId }: { agentId: string }) {
  const { refreshAgents } = useWorkspace();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [form, setForm] = useState({ name: "", system_prompt: "", llm_provider: "gemini" as Provider, model: "", temperature: 0.2, top_k: 5, use_reranker: false });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getAgent(agentId).then((value) => {
      setAgent(value);
      setForm({
        name: value.name,
        system_prompt: value.system_prompt,
        llm_provider: (value.llm_provider ?? "gemini") as Provider,
        model: value.model ?? "",
        temperature: value.temperature ?? 0.2,
        top_k: value.top_k ?? 5,
        use_reranker: Boolean(value.use_reranker),
      });
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load agent"));
  }, [agentId]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const updated = await api.updateAgent(agentId, { ...form, name: form.name.trim(), model: form.model.trim() });
      setAgent(updated); setSaved(true);
      void refreshAgents();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save");
    } finally { setSaving(false); }
  }

  if (!agent && !error) return <Skeleton className="h-96" />;

  return (
    <>
      <PageHeader title="Agent settings" description="Change how this agent searches your documents and writes answers. Changes apply to the next question." />
      <form onSubmit={save} className="space-y-6">
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold">Identity & behaviour</h2>
          <div className="space-y-1.5">
            <Label htmlFor="agent-name">Name</Label>
            <Input id="agent-name" value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={120} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="agent-prompt">Instructions (system prompt)</Label>
            <Textarea id="agent-prompt" className="min-h-40" value={form.system_prompt} onChange={(event) => update("system_prompt", event.target.value)} required />
            <p className="text-xs text-muted-foreground">Describe the role, tone, and audience. The agent always answers from your documents and cites them.</p>
          </div>
        </Card>

        <Card className="grid gap-5 p-6 md:grid-cols-2">
          <h2 className="font-semibold md:col-span-2">Model</h2>
          <div className="space-y-1.5">
            <Label htmlFor="agent-provider">Provider</Label>
            <select
              id="agent-provider"
              value={form.llm_provider}
              onChange={(event) => { const provider = event.target.value as Provider; setForm((current) => ({ ...current, llm_provider: provider, model: providers[provider].model })); setSaved(false); }}
              className="focus-ring h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
            >
              {Object.entries(providers).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="agent-model">Model name</Label>
            <Input id="agent-model" value={form.model} onChange={(event) => update("model", event.target.value)} required />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between"><Label htmlFor="agent-temperature">Creativity (temperature)</Label><span className="text-sm font-semibold tabular-nums">{form.temperature.toFixed(1)}</span></div>
            <input id="agent-temperature" type="range" min="0" max="1" step="0.1" value={form.temperature} onChange={(event) => update("temperature", Number(event.target.value))} className="w-full accent-[hsl(var(--primary))]" />
            <p className="text-xs text-muted-foreground">Lower is more factual and consistent. 0.1–0.3 works best for document Q&A.</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between"><Label htmlFor="agent-topk">Retrieval depth</Label><span className="text-sm font-semibold tabular-nums">{form.top_k} passages</span></div>
            <input id="agent-topk" type="range" min="1" max="20" step="1" value={form.top_k} onChange={(event) => update("top_k", Number(event.target.value))} className="w-full accent-[hsl(var(--primary))]" />
            <p className="text-xs text-muted-foreground">How many document passages are read before answering. Raise it if answers miss details.</p>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-4 md:col-span-2">
            <div>
              <p className="text-sm font-medium">Cohere reranker</p>
              <p className="text-xs text-muted-foreground">Re-orders passages for better relevance. Requires COHERE_API_KEY on the server.</p>
            </div>
            <Switch checked={form.use_reranker} onCheckedChange={(value) => update("use_reranker", value)} label="Cohere reranker" />
          </div>
        </Card>

        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <div className="flex items-center gap-3">
          <Button disabled={saving}>{saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}Save changes</Button>
          {saved && <span className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4" />Saved</span>}
        </div>
      </form>
    </>
  );
}
