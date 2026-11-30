import Link from "next/link";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({ compact = false, href = "/", className }: { compact?: boolean; href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("focus-ring inline-flex items-center gap-2.5 rounded-lg", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/20">
        <Sparkles className="size-[18px]" />
      </span>
      {!compact && <span className="text-lg font-bold tracking-tight">AutoRAG</span>}
    </Link>
  );
}
