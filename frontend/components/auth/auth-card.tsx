"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Info, Loader2 } from "lucide-react";

import { GoogleButton, googleClientId } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readErrorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type Mode = "login" | "signup";
const LAST_EMAIL_KEY = "autorag-last-email";

const copy = {
  login: { title: "Sign in to AutoRAG", subtitle: "Welcome back. Pick up where you left off.", submit: "Sign in" },
  signup: { title: "Create your account", subtitle: "Free to start. Your first agent is minutes away.", submit: "Create account" },
};

export function AuthCard({ initialMode = "login", className }: { initialMode?: Mode; className?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";
  const expired = searchParams.get("reason") === "expired";

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      // Ignore unavailable storage.
    }
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setPassword("");
  }

  function rememberEmail(value: string) {
    try {
      if (rememberMe) window.localStorage.setItem(LAST_EMAIL_KEY, value);
      else window.localStorage.removeItem(LAST_EMAIL_KEY);
    } catch {
      // Ignore unavailable storage.
    }
  }

  async function finish(response: Response) {
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const fallback =
        response.status === 401
          ? "Incorrect email or password"
          : response.status === 422
            ? "Enter a valid email address and a password of at least 8 characters."
            : "Unable to continue. Please try again.";
      throw new Error(readErrorMessage(payload, fallback));
    }
    const destination = searchParams.get("next") || "/dashboard";
    router.push(destination);
    router.refresh();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const normalizedEmail = email.trim();
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          remember_me: rememberMe,
          ...(isLogin ? {} : { full_name: fullName.trim() || null }),
        }),
      });
      rememberEmail(normalizedEmail);
      await finish(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue");
      setLoading(false);
    }
  }

  async function google(credential: string) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential, remember_me: rememberMe }),
      });
      await finish(response);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google sign-in failed");
      setLoading(false);
    }
  }

  return (
    <div className={cn("surface w-full p-6 sm:p-8", className)}>
      <h2 className="text-2xl font-bold tracking-tight">{copy[mode].title}</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">{copy[mode].subtitle}</p>

      {expired && isLogin && (
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-accent px-3.5 py-3 text-sm text-accent-foreground">
          <Info className="mt-0.5 size-4 shrink-0" /> Your session expired. Sign in again to continue.
        </p>
      )}

      {googleClientId && (
        <>
          <div className="mt-6">
            <GoogleButton onCredential={(credential) => void google(credential)} text={isLogin ? "signin_with" : "signup_with"} />
          </div>
          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={submit} className={cn("space-y-4", !googleClientId && "mt-6")} noValidate={false}>
        {!isLogin && (
          <div className="space-y-1.5">
            <Label htmlFor="full-name">Full name</Label>
            <Input id="full-name" autoComplete="name" placeholder="Rahul Agarwal" value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={200} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error) || undefined}
            required
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {!isLogin && <span className="text-xs text-muted-foreground">At least 8 characters</span>}
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder="••••••••"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(error) || undefined}
              className="pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="focus-ring absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="size-4 rounded border-input accent-[hsl(var(--primary))]"
          />
          Remember me for 30 days
        </label>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        )}

        <Button className="h-11 w-full" disabled={loading}>
          {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
          {copy[mode].submit}
          {!loading && <ArrowRight className="ml-2 size-4" />}
        </Button>
      </form>

      <div className="mt-6 border-t pt-5 text-center">
        <p className="text-sm text-muted-foreground">{isLogin ? "New to AutoRAG?" : "Already have an account?"}</p>
        <Button type="button" variant="outline" className="mt-3 h-11 w-full" onClick={() => switchMode(isLogin ? "signup" : "login")}>
          {isLogin ? "Create a free account" : "Sign in instead"}
        </Button>
      </div>
    </div>
  );
}
