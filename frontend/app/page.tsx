import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Code2,
  FileSearch,
  Gauge,
  Globe,
  Layers,
  LockKeyhole,
  MessageSquareQuote,
  Upload,
} from "lucide-react";

import { AuthCard } from "@/components/auth/auth-card";
import { ChatPreview } from "@/components/marketing/chat-preview";
import { SiteHeader } from "@/components/marketing/site-header";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { hasSession } from "@/lib/server/backend";

const features = [
  { icon: MessageSquareQuote, title: "Answers with citations", text: "Every claim links back to the exact document and page, so your users can verify it in one click." },
  { icon: FileSearch, title: "Hybrid search", text: "Semantic and keyword search combined, with optional reranking, to find the right passage even for codes and names." },
  { icon: Upload, title: "Any document", text: "Upload PDF, Word, Markdown, HTML, or text. Processing runs in the background with automatic retries." },
  { icon: Code2, title: "REST API & streaming", text: "Call your agent from any backend with an API key. Stream tokens in real time over Server-Sent Events." },
  { icon: Globe, title: "One-line chat widget", text: "Paste a script tag to add a chat bubble to your website, locked to the domains you approve." },
  { icon: LockKeyhole, title: "Private by design", text: "Every workspace is isolated. Keys are hashed, sessions are short-lived, and documents never mix." },
];

const steps = [
  { icon: Bot, title: "Create an agent", text: "Name it and describe what it should help with. Pick Gemini, OpenAI, Claude, or Grok." },
  { icon: Layers, title: "Add your knowledge", text: "Drag in your documents. AutoRAG splits, embeds, and indexes them for you." },
  { icon: Gauge, title: "Test and ship", text: "Ask questions in the playground, then deploy through the API or the website widget." },
];

const faqs = [
  { q: "Do I need to know machine learning?", a: "No. You upload documents and write a short description of your assistant. AutoRAG handles chunking, embeddings, search, and prompting." },
  { q: "What happens when the answer isn't in my documents?", a: "The agent says it couldn't find the answer instead of guessing, so it never invents facts that aren't in your sources." },
  { q: "Can I use it on my own website?", a: "Yes. Add the chat widget with one script tag, or call the REST API from your server for a fully custom interface." },
  { q: "Is my data shared with other users?", a: "No. Every query is filtered to your workspace and agent, in both the database and the vector index." },
];

const curlExample = `curl -X POST "$AUTORAG_API_URL/v1/agents/$AGENT_ID/chat" \\
  -H "Authorization: Bearer $AUTORAG_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"message": "What is our refund policy?", "stream": false}'`;

const widgetExample = `<script
  src="https://your-app.vercel.app/widget.js"
  data-agent-id="YOUR_AGENT_ID">
</script>`;

export default async function HomePage() {
  const signedIn = await hasSession();
  return (
    <div className="min-h-screen">
      <SiteHeader signedIn={signedIn} />

      <main>
        <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:gap-16 lg:pt-20">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
              <span className="size-1.5 rounded-full bg-emerald-500" /> Retrieval-augmented AI, without the plumbing
            </span>
            <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight sm:text-6xl">
              Turn your documents into an AI assistant <span className="bg-gradient-to-r from-violet-600 to-sky-500 bg-clip-text text-transparent">people can trust.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
              Upload your files, test answers in a playground, and ship a citation-backed assistant to your app or website in minutes.
            </p>
            <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-2">
              {["Cited answers, no guessing", "PDF, Word, Markdown, HTML", "API, streaming, and widget", "Free to start"].map((item) => (
                <li key={item} className="flex items-center gap-2.5"><CheckCircle2 className="size-4 text-primary" /> {item}</li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              {signedIn ? (
                <Button size="lg" asChild><Link href="/dashboard">Go to your dashboard <ArrowRight className="ml-2 size-4" /></Link></Button>
              ) : (
                <Button size="lg" asChild className="lg:hidden"><a href="#get-started">Get started free <ArrowRight className="ml-2 size-4" /></a></Button>
              )}
              <Button size="lg" variant="outline" asChild><a href="#how-it-works">See how it works</a></Button>
            </div>
          </div>

          <div id="get-started" className="scroll-mt-24 lg:justify-self-end lg:w-full lg:max-w-md">
            {signedIn ? (
              <div className="surface p-8 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground"><BarChart3 className="size-7" /></span>
                <h2 className="mt-5 text-2xl font-bold">Welcome back</h2>
                <p className="mt-2 text-sm text-muted-foreground">You&apos;re signed in. Jump back into your agents, documents, and analytics.</p>
                <Button asChild className="mt-6 h-11 w-full"><Link href="/dashboard">Open dashboard <ArrowRight className="ml-2 size-4" /></Link></Button>
              </div>
            ) : (
              <Suspense fallback={<div className="surface h-[560px] w-full" />}>
                <AuthCard initialMode="login" />
              </Suspense>
            )}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
          <ChatPreview />
        </section>

        <section id="features" className="scroll-mt-20 border-y bg-card/40 py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <SectionTitle eyebrow="Features" title="Everything you need to ship a reliable assistant" />
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title} className="surface p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon className="size-5" /></span>
                  <h3 className="mt-5 font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-24 sm:px-8">
          <SectionTitle eyebrow="How it works" title="From files to a live assistant in three steps" />
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="relative surface p-7">
                <span className="absolute right-6 top-6 text-5xl font-bold text-muted-foreground/15">{index + 1}</span>
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Icon className="size-5" /></span>
                <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="developers" className="scroll-mt-20 border-y bg-card/40 py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:items-center">
            <div>
              <SectionTitle align="left" eyebrow="For developers" title="Integrate in a few lines" />
              <p className="mt-5 max-w-lg leading-7 text-muted-foreground">
                Generate an API key from your agent&apos;s Deploy tab and call it from any backend, or drop the widget onto your site.
                Responses include the answer, numbered citations, and token usage.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {["Ready-to-copy cURL, Python, JavaScript, and Next.js examples", "Streaming responses over Server-Sent Events", "Domain-locked widget sessions — your API key never reaches the browser"].map((item) => (
                  <li key={item} className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /> {item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-4">
              <CodeBlock language="bash" code={curlExample} />
              <CodeBlock language="html" code={widgetExample} />
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-24 sm:px-8">
          <SectionTitle eyebrow="FAQ" title="Questions, answered" />
          <div className="mt-12 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.q} className="group surface p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {faq.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-8 py-14 text-center text-white sm:px-14">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(124,58,237,.45),transparent_35%),radial-gradient(circle_at_80%_80%,rgba(14,165,233,.3),transparent_35%)]" />
            <div className="relative">
              <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">Your first grounded agent is minutes away.</h2>
              <p className="mx-auto mt-4 max-w-xl text-slate-300">Create a free account, upload a document, and ask your first question.</p>
              <Button size="lg" asChild className="mt-8 bg-white text-slate-950 hover:bg-white/90">
                {signedIn ? <Link href="/dashboard">Open dashboard</Link> : <a href="#get-started">Get started free</a>}
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:px-8">
          <Logo />
          <p>© {new Date().getFullYear()} AutoRAG. Built with FastAPI, LangGraph, and Next.js.</p>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ eyebrow, title, align = "center" }: { eyebrow: string; title: string; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : ""}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
    </div>
  );
}
