"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/utils";

export function CopyButton({ value, className, label = "Copy" }: { value: string; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be blocked; the text is still selectable.
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={cn("focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition", className)}
      aria-label={copied ? "Copied" : label}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function CodeBlock({ code, language, className }: { code: string; language?: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-slate-800 bg-[#0d1117] text-slate-100", className)}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">{language ?? "code"}</span>
        <CopyButton value={code} className="text-slate-300 hover:bg-white/10 hover:text-white" />
      </div>
      <pre className="scrollbar-thin overflow-x-auto p-4 text-[13px] leading-6"><code>{code}</code></pre>
    </div>
  );
}
