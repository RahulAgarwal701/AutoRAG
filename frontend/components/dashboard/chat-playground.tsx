"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  Copy,
  ExternalLink,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
  Square,
  User,
} from "lucide-react";

import { Markdown, citationNumber } from "@/components/chat/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type Agent, type Citation } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  status: "streaming" | "done" | "error" | "stopped";
  error?: string;
  question?: string;
};

const suggestions = [
  "Summarize the key points of my documents",
  "What are the main topics covered?",
  "List any important dates, deadlines, or numbers",
  "What should a new reader know first?",
];

function streamError(data: unknown): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
  }
  return "The agent could not complete this request";
}

function parseBlock(block: string): { event: string; data: unknown } | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    if (line.startsWith("data:")) data.push(line.slice(5).trim());
  }
  if (!data.length) return null;
  try { return { event, data: JSON.parse(data.join("\n")) }; }
  catch { return { event, data: data.join("\n") }; }
}

function sortedCitations(citations: Citation[]): Citation[] {
  return citations
    .map((citation, position) => ({ ...citation, index: citationNumber(citation, position) }))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

function CopyMessage({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }); }}
      className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? "Copied" : "Copy"}
    </button>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-2" aria-label="Thinking">
      {[0, 1, 2].map((dot) => <span key={dot} className="size-1.5 animate-blink rounded-full bg-muted-foreground" style={{ animationDelay: `${dot * 0.18}s` }} />)}
    </span>
  );
}

export function ChatPlayground({ agentId, title }: { agentId: string; title?: string }) {
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [showSources, setShowSources] = useState(true);
  const [atBottom, setAtBottom] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const controller = useRef<AbortController | null>(null);
  const sourceRefs = useRef(new Map<number, HTMLAnchorElement>());

  useEffect(() => { api.getAgent(agentId).then(setAgent).catch(() => undefined); }, [agentId]);
  useEffect(() => () => controller.current?.abort(), []);

  const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant" && message.citations.length);
  const selected = messages.find((message) => message.id === selectedId) ?? lastAssistant;
  const sources = sortedCitations(selected?.citations ?? []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior });
  }, []);

  useLayoutEffect(() => { if (atBottom) scrollToBottom("auto"); }, [messages, atBottom, scrollToBottom]);

  useEffect(() => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
  }, [question]);

  function patch(id: string, update: (message: ChatMessage) => ChatMessage) {
    setMessages((current) => current.map((message) => (message.id === id ? update(message) : message)));
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    const assistantId = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content: message, citations: [], status: "done" },
      { id: assistantId, role: "assistant", content: "", citations: [], status: "streaming", question: message },
    ]);
    setQuestion(""); setLoading(true); setSelectedId(null); setActiveCitation(null); setAtBottom(true);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const response = await fetch(`/api/backend/api/v1/agents/${agentId}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ message, session_id: sessionId }),
        signal: abort.signal,
      });
      if (response.status === 401) { router.push("/login?reason=expired"); return; }
      if (!response.ok || !response.body) throw new Error("The chat service is unavailable. Try again in a moment.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          const parsed = parseBlock(block);
          if (!parsed) continue;
          if (parsed.event === "session") setSessionId((parsed.data as { session_id: string }).session_id);
          if (parsed.event === "token") {
            const token = (parsed.data as { text: string }).text;
            patch(assistantId, (item) => ({ ...item, content: item.content + token }));
          }
          if (parsed.event === "citations") patch(assistantId, (item) => ({ ...item, citations: parsed.data as Citation[] }));
          if (parsed.event === "error") throw new Error(streamError(parsed.data));
        }
        if (done) break;
      }
      patch(assistantId, (item) => ({ ...item, status: "done" }));
    } catch (reason) {
      if (abort.signal.aborted) {
        patch(assistantId, (item) => ({ ...item, status: "stopped" }));
      } else {
        patch(assistantId, (item) => ({ ...item, status: "error", error: reason instanceof Error ? reason.message : "Unable to send message" }));
      }
    } finally {
      setLoading(false);
      controller.current = null;
      textarea.current?.focus();
    }
  }

  function retry(message: ChatMessage) {
    if (!message.question) return;
    setMessages((current) => current.filter((item, index, all) => item.id !== message.id && !(all[index + 1]?.id === message.id && item.role === "user")));
    void send(message.question);
  }

  function reset() {
    controller.current?.abort();
    setMessages([]); setSessionId(null); setSelectedId(null); setActiveCitation(null);
  }

  function focusCitation(messageId: string, number: number) {
    setSelectedId(messageId);
    setActiveCitation(number);
    setShowSources(true);
    window.setTimeout(() => sourceRefs.current.get(number)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(question);
  }

  return (
    <div className={cn("grid gap-5", showSources && "xl:grid-cols-[minmax(0,1fr)_340px]")}>
      <div className="surface flex h-[calc(100vh-15rem)] min-h-[560px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-4" /></span>
            <div className="min-w-0">
              <h2 className="truncate font-semibold">{title ?? agent?.name ?? "Playground"}</h2>
              <p className="truncate text-xs text-muted-foreground">{agent ? `${agent.llm_provider} · ${agent.model}` : "Answers are grounded in your documents"}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={reset} disabled={!messages.length}><RotateCcw className="mr-1.5 size-3.5" />New chat</Button>
            <Button size="sm" variant="ghost" className="hidden xl:inline-flex" onClick={() => setShowSources((value) => !value)} aria-label={showSources ? "Hide sources" : "Show sources"}>
              {showSources ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
            </Button>
          </div>
        </div>

        <div
          ref={scroller}
          onScroll={(event) => { const el = event.currentTarget; setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80); }}
          className="scrollbar-thin relative flex-1 overflow-y-auto"
        >
          {!messages.length ? (
            <div className="grid h-full place-items-center p-6">
              <div className="max-w-xl text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground"><Sparkles className="size-7" /></span>
                <h3 className="mt-5 text-xl font-semibold">{agent?.greeting || "Ask anything about your documents"}</h3>
                <p className="mt-2 text-sm text-muted-foreground">Answers cite their sources. Click a number to see the exact passage.</p>
                <div className="mt-7 grid gap-2 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => void send(suggestion)} className="focus-ring rounded-xl border bg-card px-4 py-3 text-left text-sm transition hover:border-primary/40 hover:bg-accent/40">
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-7 px-4 py-6 sm:px-6">
              {messages.map((message) => message.role === "user" ? (
                <div key={message.id} className="flex animate-fade-up justify-end gap-3">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[15px] leading-7 text-primary-foreground">{message.content}</div>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><User className="size-4" /></span>
                </div>
              ) : (
                <div key={message.id} className="flex animate-fade-up gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-4" /></span>
                  <div className={cn("min-w-0 flex-1 rounded-2xl px-1 transition", selected?.id === message.id && message.citations.length > 0 && "ring-0")}>
                    {message.content ? (
                      <Markdown
                        content={message.content}
                        citations={message.citations}
                        activeCitation={selected?.id === message.id ? activeCitation : null}
                        onCitationClick={(number) => focusCitation(message.id, number)}
                        onCitationHover={(number) => { if (number !== null) { setSelectedId(message.id); } setActiveCitation(number); }}
                      />
                    ) : message.status === "streaming" ? <TypingDots /> : null}
                    {message.status === "streaming" && message.content && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-primary/70" />}

                    {message.status === "error" && (
                      <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <AlertCircle className="size-4 shrink-0" />{message.error}
                        <Button size="sm" variant="outline" className="ml-auto h-8" onClick={() => retry(message)}><RotateCcw className="mr-1.5 size-3.5" />Retry</Button>
                      </div>
                    )}
                    {message.status === "stopped" && <p className="mt-2 text-xs text-muted-foreground">Stopped.</p>}

                    {message.status !== "streaming" && message.content && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {sortedCitations(message.citations).map((citation) => (
                          <button
                            key={`${message.id}-${citation.index}`}
                            type="button"
                            onClick={() => focusCitation(message.id, citation.index ?? 1)}
                            className={cn(
                              "inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border bg-card px-2 py-1 text-xs transition hover:border-primary/40",
                              selected?.id === message.id && activeCitation === citation.index && "border-primary bg-accent",
                            )}
                          >
                            <span className="grid size-4 shrink-0 place-items-center rounded bg-primary/10 text-[10px] font-bold text-primary">{citation.index}</span>
                            <span className="truncate">{citation.document}</span>
                            {citation.page ? <span className="shrink-0 text-muted-foreground">p.{citation.page}</span> : null}
                          </button>
                        ))}
                        <CopyMessage text={message.content} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!atBottom && messages.length > 0 && (
            <button type="button" onClick={() => { setAtBottom(true); scrollToBottom(); }} className="sticky bottom-3 left-1/2 mx-auto flex -translate-x-1/2 items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-xs shadow-lg">
              <ArrowDown className="size-3.5" />Latest
            </button>
          )}
        </div>

        <form onSubmit={submit} className="border-t bg-card/80 p-3 sm:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-input bg-card p-2 shadow-sm transition focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
            <textarea
              ref={textarea}
              rows={1}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={`Message ${agent?.name ?? "your agent"}…`}
              className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-6 outline-none placeholder:text-muted-foreground/70"
            />
            {loading ? (
              <Button type="button" size="icon" variant="secondary" className="size-10 shrink-0 rounded-xl" onClick={() => controller.current?.abort()} aria-label="Stop generating">
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button size="icon" className="size-10 shrink-0 rounded-xl" disabled={!question.trim()} aria-label="Send">
                <ArrowUp className="size-4" />
              </Button>
            )}
          </div>
          <p className="mx-auto mt-2 max-w-3xl px-1 text-[11px] text-muted-foreground">Enter to send · Shift + Enter for a new line · Answers only use your uploaded documents</p>
        </form>
      </div>

      {showSources && (
        <aside className="surface flex max-h-[calc(100vh-15rem)] min-h-72 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Sources</h2>
              <p className="text-xs text-muted-foreground">{sources.length ? "Numbers match the citations in the answer" : "Citations appear here after an answer"}</p>
            </div>
            {sources.length > 0 && <Badge tone="primary">{sources.length}</Badge>}
          </div>
          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-4">
            {!sources.length ? (
              <div className="py-16 text-center"><FileText className="mx-auto size-8 text-muted-foreground/40" /><p className="mt-3 text-sm text-muted-foreground">Ask a question to see which passages were used.</p></div>
            ) : sources.map((citation) => (
              <a
                key={`${citation.index}-${citation.document}`}
                ref={(element) => { if (element) sourceRefs.current.set(citation.index ?? 0, element); }}
                href={citation.link}
                target="_blank"
                rel="noreferrer"
                onMouseEnter={() => setActiveCitation(citation.index ?? null)}
                onMouseLeave={() => setActiveCitation(null)}
                className={cn(
                  "block rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm",
                  activeCitation === citation.index && "border-primary ring-2 ring-primary/15",
                )}
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">{citation.index}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{citation.document}</p>
                    <p className="text-xs text-muted-foreground">{citation.page ? `Page ${citation.page}` : "Source document"}</p>
                  </div>
                  <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                </div>
                <p className="mt-3 line-clamp-5 border-l-2 border-primary/30 pl-3 text-xs leading-5 text-muted-foreground">{citation.snippet}</p>
              </a>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
