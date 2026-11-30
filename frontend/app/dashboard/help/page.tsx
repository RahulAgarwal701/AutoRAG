import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BookOpen, Bot, Code2, FileText, MessageSquare } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Help & guides" };

const guides = [
  { icon: Bot, title: "Create an agent", text: "Give it a name and a short description of what it should answer. You can change the model and prompt later in the agent's Settings tab.", href: "/dashboard/agents/new" },
  { icon: FileText, title: "Add documents", text: "Upload PDF, DOCX, TXT, Markdown, or HTML in the Documents tab. Wait until the status says Ready before asking questions.", href: "/dashboard/agents" },
  { icon: MessageSquare, title: "Test in the playground", text: "Ask specific questions. Numbers like [1] in an answer match the numbered sources on the right.", href: "/dashboard/playground" },
  { icon: Code2, title: "Deploy", text: "Open the agent's Deploy tab to generate an API key, copy ready-made code, or embed the chat widget on your website.", href: "/dashboard/developers" },
];

const troubleshooting = [
  { q: "A document is stuck on Pending", a: "Free servers sleep when idle. The first upload after a break can take a minute while the server and background worker wake up. Refresh the Documents tab after a minute." },
  { q: "A document failed", a: "Scanned PDFs without selectable text and password-protected files can't be read. Export the file as a text-based PDF or DOCX and upload it again." },
  { q: "The agent says it couldn't find the answer", a: "The answer must appear in a Ready document. Try more specific wording, upload the relevant file, or raise Retrieval depth in the agent's Settings tab." },
  { q: "The widget doesn't appear on my website", a: "Add your site's exact origin in the Deploy tab — https://example.com and https://www.example.com are different. Check the browser console for the exact error." },
  { q: "My API call returns 401", a: "Send the key as Authorization: Bearer ark_live_… and make sure it hasn't been revoked. Keys are shown only once when created." },
];

export default function HelpPage() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Help & guides" description="Everything you need to go from your first upload to a deployed assistant." />
      <div className="grid gap-4 md:grid-cols-2">
        {guides.map(({ icon: Icon, title, text, href }) => (
          <Link key={title} href={href} className="surface group flex gap-4 p-5 transition hover:border-primary/40">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon className="size-5" /></span>
            <div>
              <h2 className="font-semibold group-hover:text-primary">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
            </div>
          </Link>
        ))}
      </div>
      <Card className="mt-6 p-6">
        <div className="flex items-center gap-2"><AlertTriangle className="size-5 text-amber-500" /><h2 className="font-semibold">Troubleshooting</h2></div>
        <div className="mt-4 divide-y">
          {troubleshooting.map((item) => (
            <details key={item.q} className="group py-3 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
                {item.q}<span className="text-muted-foreground transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </Card>
      <Card className="mt-6 flex items-center gap-4 p-5">
        <BookOpen className="size-5 text-primary" />
        <p className="text-sm text-muted-foreground">Building an integration? See the <Link href="/dashboard/developers" className="font-medium text-primary hover:underline">API reference</Link> for endpoints, streaming, and error codes.</p>
      </Card>
    </>
  );
}
