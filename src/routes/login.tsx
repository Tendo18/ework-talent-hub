import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, Loader2, LockKeyhole, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile, homeForRole, useAuth } from "@/lib/auth";
import { Wordmark } from "@/components/Wordmark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — EWork" },
      { name: "description", content: "Sign in to EWork, the applicant tracking system." },
      { property: "og:title", content: "Sign in — EWork" },
      { property: "og:description", content: "Sign in to EWork, the applicant tracking system." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

const valuePoints = [
  "Every candidate, in one clear pipeline",
  "Less admin, more meaningful conversations",
  "Decisions your whole team can see",
];

function LoginPage() {
  const navigate = useNavigate();
  const { profile, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && profile && !busy) navigate({ to: homeForRole(profile.role), replace: true });
  }, [loading, profile, busy, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const p = await fetchProfile(data.user.id);
      navigate({ to: homeForRole(p.role), replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(28rem,0.92fr)]">
      <section className="relative hidden min-h-screen overflow-hidden bg-brand-gradient lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="pointer-events-none absolute -right-28 -top-28 size-96 rounded-full border border-primary-foreground/10" />
        <div className="pointer-events-none absolute -right-12 -top-12 size-72 rounded-full border border-primary-foreground/10" />
        <Wordmark inverse className="relative" />

        <div className="relative max-w-xl py-16">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/15 px-3 py-1 text-xs font-semibold tracking-wide text-primary-foreground/80">
            <span className="size-1.5 rounded-full bg-highlight" />
            A better way to hire, together
          </div>
          <h2 className="max-w-lg font-display text-5xl font-extrabold leading-[1.08] tracking-[-0.055em] text-primary-foreground xl:text-6xl">
            Hiring, without the spreadsheet chaos.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-primary-foreground/75">
            One calm workspace for your team to find, move, and hire the right people.
          </p>
          <ul className="mt-10 space-y-4">
            {valuePoints.map((point) => (
              <li key={point} className="flex items-center gap-3 text-sm font-medium text-primary-foreground/90">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-foreground/10 text-highlight">
                  <Check className="size-3.5" strokeWidth={2.5} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs font-medium tracking-wide text-primary-foreground/50">
          Built for thoughtful hiring teams.
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8 lg:min-h-full lg:px-12">
        <div className="w-full max-w-md">
          <Wordmark className="mb-6 flex justify-center lg:hidden" />
          <div className="rounded-xl border bg-card p-6 shadow-soft sm:p-8">
            <div className="mb-7">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Welcome back</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sign in to keep your hiring moving.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-5">
              {error && (
                <Alert variant="destructive" className="rounded-lg">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <Label htmlFor="email" className="font-medium text-foreground">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="h-11 bg-background/70 pl-10 focus:bg-card"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="font-medium text-foreground">
                  Password
                </Label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 bg-background/70 pl-10 focus:bg-card"
                  />
                </div>
              </div>
              <Button type="submit" className="h-11 w-full font-semibold shadow-lift" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </div>
          <p className="mt-5 text-center text-xs text-muted-foreground">
            Protected access for your hiring team.
          </p>
        </div>
      </section>
    </main>
  );
}
