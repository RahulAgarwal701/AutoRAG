"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, MessageSquare, Rocket, Settings2 } from "lucide-react";

import { cn } from "@/lib/utils";

const tabs = [
  { suffix: "", label: "Overview", icon: LayoutDashboard },
  { suffix: "/documents", label: "Documents", icon: FileText },
  { suffix: "/playground", label: "Playground", icon: MessageSquare },
  { suffix: "/deploy", label: "Deploy & API", icon: Rocket },
  { suffix: "/settings", label: "Settings", icon: Settings2 },
];

export function AgentTabs({ agentId }: { agentId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/agents/${agentId}`;
  return (
    <nav className="scrollbar-thin mb-7 flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm">
      {tabs.map(({ suffix, label, icon: Icon }) => {
        const href = `${base}${suffix}`;
        const active = suffix ? pathname.startsWith(href) || (suffix === "/deploy" && pathname.startsWith(`${base}/api-keys`)) : pathname === base;
        return (
          <Link key={label} href={href} className={cn(
            "focus-ring inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition",
            active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}>
            <Icon className="size-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
