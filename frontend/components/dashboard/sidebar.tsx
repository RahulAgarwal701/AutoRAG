"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Bot,
  ChevronsLeft,
  ChevronsRight,
  Code2,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";

import { useWorkspace } from "@/components/dashboard/user-context";
import { Logo } from "@/components/logo";
import { ThemeIconToggle, ThemeSegmented } from "@/components/theme/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const sections: { title: string; items: NavItem[] }[] = [
  {
    title: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/agents", label: "Agents", icon: Bot },
      { href: "/dashboard/playground", label: "Playground", icon: MessageSquare },
      { href: "/dashboard/usage", label: "Usage", icon: BarChart3 },
    ],
  },
  {
    title: "Build",
    items: [{ href: "/dashboard/developers", label: "API & Developers", icon: Code2 }],
  },
  {
    title: "Account",
    items: [
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
      { href: "/dashboard/help", label: "Help & guides", icon: LifeBuoy },
    ],
  },
];

const COLLAPSE_KEY = "autorag-sidebar-collapsed";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, agents } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1"); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-width", collapsed ? "5rem" : "17rem");
  }, [collapsed]);
  useEffect(() => setOpen(false), [pathname]);

  function toggleCollapsed() {
    setCollapsed((value) => {
      try { window.localStorage.setItem(COLLAPSE_KEY, value ? "0" : "1"); } catch { /* ignore */ }
      return !value;
    });
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const allSections = user?.is_admin
    ? [...sections, { title: "Admin", items: [{ href: "/dashboard/admin", label: "Admin console", icon: ShieldCheck }] }]
    : sections;

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));

  function content(compact: boolean) {
    return (
      <div className="flex h-full flex-col">
        <div className={cn("flex h-16 shrink-0 items-center", compact ? "justify-center px-2" : "justify-between px-5")}>
          <Logo compact={compact} href="/dashboard" />
        </div>
        <div className={cn("pb-2", compact ? "px-3" : "px-4")}>
          <Button asChild className={cn("w-full shadow-lg shadow-primary/15", compact && "px-0")} title="Create agent">
            <Link href="/dashboard/agents/new">
              <Plus className={cn("size-4", !compact && "mr-2")} />
              {!compact && "Create agent"}
            </Link>
          </Button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
          {allSections.map((section) => (
            <div key={section.title} className="mt-5">
              {!compact && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{section.title}</p>}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={compact ? item.label : undefined}
                      className={cn(
                        "focus-ring group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                        compact && "justify-center px-0 py-2.5",
                        active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className="size-[18px] shrink-0" />
                      {!compact && item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {!compact && agents.length > 0 && (
            <div className="mt-6">
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">Recent agents</p>
              <div className="space-y-0.5">
                {agents.slice(0, 5).map((agent) => {
                  const href = `/dashboard/agents/${agent.id}`;
                  return (
                    <Link
                      key={agent.id}
                      href={href}
                      className={cn(
                        "focus-ring flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm transition",
                        pathname.startsWith(href) ? "text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-[10px] font-bold text-white">
                        {agent.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate">{agent.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="shrink-0 border-t p-3">
          {!compact && <ThemeSegmented className="mb-3 w-full" />}
          <div className={cn("flex items-center gap-3 rounded-xl p-2", compact && "flex-col")}>
            <Avatar name={user?.full_name} email={user?.email} src={user?.avatar_url} />
            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user?.full_name || user?.email?.split("@")[0] || "…"}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
            )}
            {compact && <ThemeIconToggle />}
            <button onClick={() => void logout()} className="focus-ring grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Sign out" title="Sign out">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden border-r bg-sidebar/95 backdrop-blur transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? "5rem" : "17rem" }}
      >
        {content(collapsed)}
        <button
          onClick={toggleCollapsed}
          className="focus-ring absolute -right-3 top-20 grid size-6 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm hover:text-foreground"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="size-3.5" /> : <ChevronsLeft className="size-3.5" />}
        </button>
      </aside>

      <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b bg-background/85 px-4 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-2">
          <ThemeIconToggle />
          <button className="focus-ring rounded-lg p-2" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 w-72 animate-in slide-in-from-left bg-sidebar shadow-2xl">
            <button className="absolute right-3 top-4 rounded-lg p-2" onClick={() => setOpen(false)} aria-label="Close menu">
              <X className="size-5" />
            </button>
            {content(false)}
          </aside>
        </div>
      )}
    </>
  );
}
