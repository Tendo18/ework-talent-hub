import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut, Briefcase } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, ROLE_LABEL } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loading, ErrorBox } from "@/components/FullScreenState";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  component: AppShell,
});

function AppShell() {
  const { loading, profile, error, session, reload } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function logout() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  const name = profile?.full_name || profile?.email || session?.user.email || "";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4">
          <div className="flex items-center gap-1.5 font-semibold tracking-tight">
            <span className="flex size-6 items-center justify-center rounded bg-primary text-primary-foreground">
              <Briefcase className="size-3.5" />
            </span>
            EWork
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {profile && (
              <>
                <span className="hidden max-w-[14rem] truncate text-sm sm:inline" title={name}>{name}</span>
                <Badge variant={profile.role === "admin" ? "default" : "secondary"}>{ROLE_LABEL[profile.role]}</Badge>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={logout} aria-label="Log out">
              <LogOut className="size-4" /> <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {loading ? (
          <Loading label="Loading your profile…" />
        ) : error || !profile ? (
          <ErrorBox
            title="Couldn't load your profile"
            message={error ?? "No profile found."}
            action={<><Button size="sm" onClick={reload}>Retry</Button><Button size="sm" variant="outline" onClick={logout}>Log out</Button></>}
          />
        ) : (
          <Outlet />
        )}
      </main>
    </div>
  );
}
