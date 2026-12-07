import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  ChevronDown,
  Columns3,
  FileText,
  LogOut,
  Menu,
  Search,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { navigationForRole, pageTitleForPath, type AppPath } from "@/lib/navigation";
import { Wordmark } from "@/components/Wordmark";
import { RoleBadge } from "@/components/RoleBadge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Loading, ErrorBox } from "@/components/FullScreenState";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  component: AppShell,
});

const NAV_ICONS: Record<AppPath, LucideIcon> = {
  "/jobs": BriefcaseBusiness,
  "/board": Columns3,
  "/users": UsersRound,
  "/open-jobs": Search,
  "/my-applications": FileText,
};

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { profile } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  if (!profile) return null;

  const items = navigationForRole(profile.role);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 shrink-0 items-center border-b px-5">
        <Wordmark />
      </div>

      <nav className="flex-1 px-3 py-5" aria-label="Main navigation">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Workspace
        </p>
        <div className="space-y-1">
          {items.map((item) => {
            const active = pathname === item.to;
            const Icon = NAV_ICONS[item.to];
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => onNavigate?.()}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className={cn("size-[1.125rem]", active && "text-primary")} strokeWidth={active ? 2.25 : 1.8} />
                {item.title}
                {active && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-4">
        <div className="rounded-lg border bg-secondary/60 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Your workspace
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-foreground">
            {profile.company || "EWork hiring team"}
          </p>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const { loading, profile, error, session, reload } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  async function logout() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  const name = profile?.full_name || profile?.email || session?.user.email || "";
  const pageTitle = pageTitleForPath(pathname);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "EW";

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r lg:block">
        <SidebarContent />
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Open navigation">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[18rem] p-0 sm:max-w-[18rem]">
              <SheetHeader className="sr-only">
                <SheetTitle>Main navigation</SheetTitle>
              </SheetHeader>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight text-foreground">{pageTitle}</h1>
          </div>

          <div className="ml-auto flex items-center">
            {profile ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-11 gap-2 rounded-full px-1.5 hover:bg-secondary sm:rounded-lg sm:px-2"
                    aria-label="Open user menu"
                  >
                    <Avatar className="size-8 border border-primary/10">
                      <AvatarFallback className="bg-primary-soft font-display text-xs font-bold text-primary">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-36 truncate text-sm font-semibold md:block">{name}</span>
                    <RoleBadge role={profile.role} className="hidden xl:inline-flex" />
                    <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 rounded-lg p-2 shadow-soft">
                  <DropdownMenuLabel className="px-2 py-2 font-normal">
                    <p className="truncate font-display text-sm font-bold text-foreground">{name}</p>
                    {profile.full_name && <p className="mt-0.5 truncate text-xs text-muted-foreground">{profile.email}</p>}
                    <RoleBadge role={profile.role} className="mt-2.5" />
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuItem
                    onSelect={() => void logout()}
                    className="mt-1 cursor-pointer rounded-md px-3 py-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <LogOut className="size-4" />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button size="sm" variant="ghost" onClick={logout} aria-label="Log out">
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {loading ? (
            <Loading label="Loading your profile…" />
          ) : error || !profile ? (
            <ErrorBox
              title="Couldn't load your profile"
              message={error ?? "No profile found."}
              action={
                <>
                  <Button size="sm" onClick={reload}>
                    Retry
                  </Button>
                  <Button size="sm" variant="outline" onClick={logout}>
                    Log out
                  </Button>
                </>
              }
            />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
