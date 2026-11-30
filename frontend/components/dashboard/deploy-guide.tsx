"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CodeBlock, CopyButton } from "@/components/ui/code-block";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs } from "@/components/ui/tabs";
import { api, type Agent, type ApiKey, type ApiKeyCreated } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import {
  apiBaseUrl,
  buildSnippet,
  envFile,
  sampleResponse,
  snippetTabs,
  widgetSnippet,
  type SnippetLanguage,
} from "@/lib/integration-snippets";
import { cn } from "@/lib/utils";

function Step({ number, title, description, children }: { number: number; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="relative pl-12">
      <span className="absolute left-0 top-0 grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{number}</span>
      <h3 className="text-lg font-semibold leading-8">{title}</h3>
      {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function DeployGuide({ agentId, mode = "full" }: { agentId: string; mode?: "full" | "compact" }) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [created, setCreated] = useState<ApiKeyCreated | null>(null);
  const [language, setLanguage] = useState<SnippetLanguage>("curl");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [origins, setOrigins] = useState<string[]>([]);
  const [originInput, setOriginInput] = useState("");
  const [originError, setOriginError] = useState("");
  const [color, setColor] = useState("#7c3aed");
  const [position, setPosition] = useState<"bottom-right" | "bottom-left">("bottom-right");
  const [greeting, setGreeting] = useState("");
  const [savingWidget, setSavingWidget] = useState(false);
  const [widgetSaved, setWidgetSaved] = useState(false);

  const loadKeys = useCallback(() => api.listApiKeys(agentId).then(setKeys), [agentId]);

  useEffect(() => {
    api.getAgent(agentId).then((value) => {
      setAgent(value);
      setOrigins(value.allowed_origins ?? []);
      const theme = (value.theme ?? {}) as { primary_color?: string; position?: string };
      if (typeof theme.primary_color === "string") setColor(theme.primary_color);
      if (theme.position === "bottom-left") setPosition("bottom-left");
      setGreeting(value.greeting ?? "");
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load agent"));
    loadKeys().catch(() => undefined);
  }, [agentId, loadKeys]);

  async function createKey() {
    setCreating(true); setError("");
    try {
      const key = await api.createApiKey(agentId);
      setCreated(key);
      await loadKeys();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create key");
    } finally { setCreating(false); }
  }

  async function revoke(key: ApiKey) {
    if (!window.confirm(`Revoke ${key.prefix}…? Apps using this key will stop working immediately.`)) return;
    try { await api.revokeApiKey(agentId, key.id); await loadKeys(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to revoke key"); }
  }

  function addOrigin() {
    const normalized = normalizeOrigin(originInput);
    if (!normalized) { setOriginError("Enter a full origin such as https://www.example.com"); return; }
    if (!origins.includes(normalized)) setOrigins([...origins, normalized]);
    setOriginInput(""); setOriginError(""); setWidgetSaved(false);
  }

  async function saveWidget() {
    if (!agent) return;
    setSavingWidget(true); setError("");
    try {
      const updated = await api.updateWidget(agentId, {
        greeting: greeting.trim() || `Hi! Ask ${agent.name} a question.`,
        theme: { ...(agent.theme ?? {}), primary_color: color, position },
        allowed_origins: origins,
      });
      setAgent(updated); setWidgetSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save widget settings");
    } finally { setSavingWidget(false); }
  }

  const activeKeys = keys.filter((key) => !key.revoked);
  const snippet = buildSnippet(language, agentId, created?.key);
  const currentTab = snippetTabs.find((tab) => tab.value === language);

  return (
    <div className="space-y-6">
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <Card className="p-6 sm:p-8">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Use this agent in your application</h2>
            <p className="mt-1 text-sm text-muted-foreground">Server-to-server REST API. Works from any language that can send HTTPS requests.</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Agent ID</span>
            <code className="font-mono font-semibold">{agentId}</code>
            <CopyButton value={agentId} label="" className="text-muted-foreground hover:bg-card" />
          </div>
        </div>

        <div className="space-y-10">
          <Step number={1} title="Generate an API key" description="The key identifies your app. It's shown only once, so copy it into your server's environment variables right away.">
            {created ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300"><ShieldCheck className="size-5" />Key created — copy it now</div>
                <div className="mt-3 flex gap-2">
                  <code className="min-w-0 flex-1 overflow-x-auto rounded-xl bg-card px-3 py-2.5 font-mono text-sm ring-1 ring-emerald-200 dark:ring-emerald-500/30">{created.key}</code>
                  <CopyButton value={created.key} className="border bg-card px-3 hover:bg-muted" />
                </div>
                <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300/80">The snippets below now include this key. After you leave this page it can&apos;t be shown again.</p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => void createKey()} disabled={creating}>
                  {creating ? <Loader2 className="mr-2 size-4 animate-spin" /> : <KeyRound className="mr-2 size-4" />}Generate API key
                </Button>
                <span className="text-sm text-muted-foreground">{activeKeys.length ? `${activeKeys.length} active key${activeKeys.length > 1 ? "s" : ""}` : "No keys yet"}</span>
              </div>
            )}
            {keys.length > 0 && mode === "full" && (
              <div className="mt-4 divide-y overflow-hidden rounded-xl border">
                {keys.map((key) => (
                  <div key={key.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <code className="font-mono font-semibold">{key.prefix}••••••••</code>
                    <Badge tone={key.revoked ? "danger" : "success"}>{key.revoked ? "Revoked" : "Active"}</Badge>
                    <span className="text-xs text-muted-foreground">Created {formatDate(key.created_at)} · Last used {formatDate(key.last_used_at)}</span>
                    {!key.revoked && <Button size="sm" variant="ghost" className="ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10" onClick={() => void revoke(key)}><Trash2 className="mr-1.5 size-3.5" />Revoke</Button>}
                  </div>
                ))}
              </div>
            )}
          </Step>

          <Step number={2} title="Store it as environment variables" description="Add these to your backend's .env file (or your host's environment settings). Never put the key in frontend or mobile code.">
            <CodeBlock language=".env" code={envFile(agentId, created?.key)} />
          </Step>

          <Step number={3} title="Send a question from your code" description="POST the user's message. Pass the returned session_id on the next call to keep conversation memory.">
            <Tabs value={language} onChange={setLanguage} items={snippetTabs.map(({ value, label }) => ({ value, label }))} />
            <CodeBlock className="mt-3" language={currentTab?.language} code={snippet} />
          </Step>

          <Step number={4} title="Show the answer and its sources" description="The response contains the Markdown answer, numbered citations that match the [n] markers, and token usage.">
            <div className="grid gap-4 lg:grid-cols-[1fr_.9fr]">
              <CodeBlock language="json" code={sampleResponse} />
              <div className="overflow-hidden rounded-xl border text-sm">
                {[
                  ["session_id", "Send it back to continue the same conversation."],
                  ["answer", "Markdown text. Render it with any Markdown library."],
                  ["citations[].index", "Matches the [n] marker in the answer."],
                  ["citations[].link", "Signed link to the source file (expires after 15 minutes)."],
                  ["usage", "Estimated tokens for this call."],
                ].map(([field, text]) => (
                  <div key={field} className="flex gap-3 border-b px-4 py-3 last:border-0">
                    <code className="w-36 shrink-0 font-mono text-xs font-semibold text-primary">{field}</code>
                    <span className="text-muted-foreground">{text}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              {[
                ["401", "Missing, wrong, or revoked API key."],
                ["404", "The agent ID doesn't exist or isn't yours."],
                ["429", "Rate limit reached — wait and retry."],
              ].map(([code, text]) => (
                <div key={code} className="rounded-xl border bg-muted/40 px-4 py-3"><span className="font-mono font-semibold">{code}</span> <span className="text-muted-foreground">{text}</span></div>
              ))}
            </div>
          </Step>
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Globe className="size-5" /></span>
          <div>
            <h2 className="text-xl font-bold">Embed the chat widget on your website</h2>
            <p className="mt-1 text-sm text-muted-foreground">No backend needed. The widget uses short-lived sessions locked to the websites you allow — your API key is never exposed.</p>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="space-y-5">
            <div>
              <Label htmlFor="origin">Allowed websites</Label>
              <p className="mt-1 text-xs text-muted-foreground">Exact origins only. <code>https://example.com</code> and <code>https://www.example.com</code> are different.</p>
              <div className="mt-2 flex gap-2">
                <Input id="origin" placeholder="https://www.example.com" value={originInput} onChange={(event) => setOriginInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addOrigin(); } }} />
                <Button type="button" variant="outline" onClick={addOrigin}><Plus className="size-4" /></Button>
              </div>
              {originError && <p className="mt-1.5 text-xs text-rose-600">{originError}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {origins.length ? origins.map((origin) => (
                  <span key={origin} className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 py-1 pl-3 pr-1 text-xs font-medium">
                    {origin}
                    <button type="button" onClick={() => { setOrigins(origins.filter((item) => item !== origin)); setWidgetSaved(false); }} className="grid size-5 place-items-center rounded-full hover:bg-card" aria-label={`Remove ${origin}`}>×</button>
                  </span>
                )) : <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400"><AlertTriangle className="size-3.5" />No websites allowed yet — the widget won&apos;t load anywhere.</span>}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="widget-color">Button colour</Label>
                <div className="mt-2 flex items-center gap-2">
                  <input id="widget-color" type="color" value={color} onChange={(event) => { setColor(event.target.value); setWidgetSaved(false); }} className="h-11 w-14 cursor-pointer rounded-xl border bg-card p-1" />
                  <Input value={color} onChange={(event) => { setColor(event.target.value); setWidgetSaved(false); }} className="font-mono" />
                </div>
              </div>
              <div>
                <Label>Position</Label>
                <Tabs className="mt-2 w-full" value={position} onChange={(value) => { setPosition(value); setWidgetSaved(false); }} items={[{ value: "bottom-right", label: "Bottom right" }, { value: "bottom-left", label: "Bottom left" }]} />
              </div>
            </div>
            <div>
              <Label htmlFor="widget-greeting">Greeting message</Label>
              <Input id="widget-greeting" className="mt-2" value={greeting} onChange={(event) => { setGreeting(event.target.value); setWidgetSaved(false); }} placeholder="Hi! How can I help?" maxLength={500} />
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={() => void saveWidget()} disabled={savingWidget || !agent || !origins.length} title={origins.length ? undefined : "Add at least one website first"}>
                {savingWidget ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}Save widget settings
              </Button>
              {widgetSaved && <span className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4" />Saved</span>}
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Paste before <code>&lt;/body&gt;</code> on every page</p>
              <CodeBlock language="html" code={widgetSnippet(agentId)} />
            </div>
            <div className="rounded-xl border bg-muted/40 p-4 text-sm">
              <p className="font-medium">Checklist</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
                <li>Add each website origin above and click Save.</li>
                <li>Paste the script tag into your site&apos;s HTML or layout template.</li>
                <li>Reload your site — a chat button appears in the corner.</li>
                <li>Not showing? Open the browser console; it explains blocked origins.</li>
              </ol>
            </div>
          </div>
        </div>
      </Card>

      {mode === "full" && (
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">API base URL <code className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{apiBaseUrl()}</code></p>
          <Link href="/dashboard/developers" className={cn("inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline")}>Full API reference <ExternalLink className="size-3.5" /></Link>
        </Card>
      )}
    </div>
  );
}
