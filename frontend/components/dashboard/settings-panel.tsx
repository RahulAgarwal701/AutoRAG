"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Loader2, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/dashboard/page-header";
import { useWorkspace } from "@/components/dashboard/user-context";
import { useTheme, type ThemePreference } from "@/components/theme/theme-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ThemeCards() {
  const { theme, setTheme } = useTheme();
  const options: { value: ThemePreference; label: string; icon: typeof Sun; preview: string }[] = [
    { value: "light", label: "Light", icon: Sun, preview: "bg-white border-slate-200" },
    { value: "dark", label: "Dark", icon: Moon, preview: "bg-[#12141c] border-slate-700" },
    { value: "system", label: "System", icon: Monitor, preview: "bg-gradient-to-r from-white from-50% to-[#12141c] to-50% border-slate-300" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {options.map(({ value, label, icon: Icon, preview }) => (
        <button
          key={value}
          type="button"
          onClick={() => setTheme(value)}
          className={cn(
            "focus-ring relative rounded-2xl border-2 p-3 text-left transition",
            theme === value ? "border-primary" : "border-transparent bg-muted/50 hover:border-border",
          )}
        >
          <div className={cn("h-20 rounded-xl border", preview)} />
          <div className="mt-3 flex items-center gap-2 text-sm font-medium"><Icon className="size-4" />{label}</div>
          {theme === value && <span className="absolute right-4 top-4 grid size-5 place-items-center rounded-full bg-primary text-white"><Check className="size-3" /></span>}
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel() {
  const router = useRouter();
  const { user, setUser } = useWorkspace();
  const [fullName, setFullName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordState, setPasswordState] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const hasPassword = user ? user.auth_provider !== "google" : true;

  useEffect(() => { if (user) setFullName(user.full_name ?? ""); }, [user]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setSavingProfile(true); setProfileMessage("");
    try {
      setUser(await api.updateMe({ full_name: fullName.trim() || null }));
      setProfileMessage("Saved");
    } catch (reason) {
      setProfileMessage(reason instanceof Error ? reason.message : "Unable to save");
    } finally { setSavingProfile(false); }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setSavingPassword(true); setPasswordState(null);
    try {
      await api.changePassword({ current_password: hasPassword ? currentPassword : null, new_password: newPassword });
      setPasswordState({ tone: "success", text: "Password updated" });
      setCurrentPassword(""); setNewPassword("");
    } catch (reason) {
      setPasswordState({ tone: "error", text: reason instanceof Error ? reason.message : "Unable to update password" });
    } finally { setSavingPassword(false); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <PageHeader eyebrow="Account" title="Settings" description="Manage your profile, appearance, and sign-in security." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav className="hidden space-y-1 text-sm lg:block">
          {["Profile", "Appearance", "Security", "Session"].map((item) => (
            <a key={item} href={`#${item.toLowerCase()}`} className="block rounded-xl px-3 py-2 text-muted-foreground transition hover:bg-muted hover:text-foreground">{item}</a>
          ))}
        </nav>
        <div className="space-y-6">
          <Card id="profile" className="scroll-mt-24 p-6">
            <h2 className="font-semibold">Profile</h2>
            <div className="mt-5 flex items-center gap-4">
              <Avatar name={user?.full_name} email={user?.email} src={user?.avatar_url} className="size-14 text-base" />
              <div>
                <p className="font-medium">{user?.email}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge tone="primary">{user?.auth_provider === "google" ? "Google account" : user?.auth_provider === "password+google" ? "Email + Google" : "Email & password"}</Badge>
                  {user?.is_admin && <Badge tone="success">Admin</Badge>}
                  <span>Member since {formatDate(user?.created_at)}</span>
                </div>
              </div>
            </div>
            <form onSubmit={saveProfile} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="settings-name">Display name</Label>
                <Input id="settings-name" value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={200} placeholder="Your name" />
              </div>
              <Button disabled={savingProfile}>{savingProfile && <Loader2 className="mr-2 size-4 animate-spin" />}Save</Button>
            </form>
            {profileMessage && <p className="mt-2 text-sm text-muted-foreground">{profileMessage}</p>}
          </Card>

          <Card id="appearance" className="scroll-mt-24 p-6">
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose how AutoRAG looks on this device. System follows your operating system setting.</p>
            <div className="mt-5"><ThemeCards /></div>
          </Card>

          <Card id="security" className="scroll-mt-24 p-6">
            <h2 className="font-semibold">{hasPassword ? "Change password" : "Set a password"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasPassword ? "Use at least 8 characters." : "You signed up with Google. Add a password to also sign in with your email."}
            </p>
            <form onSubmit={savePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
              {hasPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="current-password">Current password</Label>
                  <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <Button disabled={savingPassword}>{savingPassword && <Loader2 className="mr-2 size-4 animate-spin" />}Update password</Button>
                {passwordState && <span className={cn("text-sm", passwordState.tone === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>{passwordState.text}</span>}
              </div>
            </form>
          </Card>

          <Card id="session" className="scroll-mt-24 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Session</h2>
              <p className="mt-1 text-sm text-muted-foreground">Last sign-in {formatDate(user?.last_login_at)}.</p>
            </div>
            <Button variant="outline" onClick={() => void logout()}><LogOut className="mr-2 size-4" />Sign out</Button>
          </Card>
        </div>
      </div>
    </>
  );
}
