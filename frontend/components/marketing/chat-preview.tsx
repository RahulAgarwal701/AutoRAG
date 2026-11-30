import { Bot, FileText, User } from "lucide-react";

/** Static illustration of a cited answer, used on the homepage. */
export function ChatPreview() {
  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <span className="size-2.5 rounded-full bg-rose-400" />
        <span className="size-2.5 rounded-full bg-amber-400" />
        <span className="size-2.5 rounded-full bg-emerald-400" />
        <span className="ml-3 text-xs font-medium text-muted-foreground">HR Policy Assistant · Playground</span>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <div className="flex justify-end gap-2.5">
          <p className="max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">How many paid leave days do new employees get?</p>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><User className="size-3.5" /></span>
        </div>
        <div className="flex gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white"><Bot className="size-3.5" /></span>
          <div className="max-w-[88%] space-y-2 rounded-2xl rounded-tl-md bg-muted px-4 py-3 leading-6">
            <p>New employees get <strong>18 paid leave days</strong> per year <Cite n={1} />.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Leave is <strong>pro-rated</strong> in the first year <Cite n={1} /></li>
              <li>Up to <strong>5 unused days</strong> carry over to the next year <Cite n={2} /></li>
            </ul>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { n: 1, doc: "Employee-Handbook.pdf", page: "Page 12" },
            { n: 2, doc: "Leave-Policy-2026.docx", page: "Section 4.2" },
          ].map((source) => (
            <div key={source.n} className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5">
              <span className="grid size-6 place-items-center rounded-md bg-accent text-[11px] font-bold text-accent-foreground">{source.n}</span>
              <FileText className="size-4 text-muted-foreground" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{source.doc}</p>
                <p className="text-[11px] text-muted-foreground">{source.page}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Cite({ n }: { n: number }) {
  return <sup className="ml-0.5 inline-grid size-[18px] place-items-center rounded-md bg-accent align-middle text-[10px] font-bold text-accent-foreground">{n}</sup>;
}
