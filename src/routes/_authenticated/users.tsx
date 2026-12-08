import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MoreHorizontal, Plus, Search, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { RoleGate } from "@/components/RoleGate";
import { RoleBadge } from "@/components/RoleBadge";
import { CreateUserDialog } from "@/components/CreateUserDialog";
import { DeleteUserDialog } from "@/components/DeleteUserDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { roleDisplayLabel, useAuth, type Role } from "@/lib/auth";
import { usersQueryOptions } from "@/lib/users-query";
import { countByTab, filterUsers, otherRoles, type UserRow, type UserTab } from "@/lib/users";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "Users — EWork" },
      { name: "description", content: "Manage your EWork hiring team." },
      { property: "og:title", content: "Users — EWork" },
      { property: "og:description", content: "Manage your EWork hiring team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <RoleGate allow={["admin"]}><UsersPage /></RoleGate>,
});

const TABS: { value: UserTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "admin", label: "Admins" },
  { value: "recruiter", label: "Recruiters" },
  { value: "job_seeker", label: "Candidates" },
];

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

function UsersPage() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const options = usersQueryOptions(profile!.id);
  const query = useQuery(options);
  const [tab, setTab] = useState<UserTab>("all");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: options.queryKey });

  async function changeRole(user: UserRow, role: Role) {
    setSavingId(user.id);
    try {
      const { data, error } = await supabase.from("profiles").update({ role }).eq("id", user.id).select("id");
      if (error || !data?.length) { toast.error("Couldn't change the role. Please try again."); return; }
      toast.success(`${user.full_name || user.email} is now ${roleDisplayLabel(role)}`);
      await refresh().catch(() => undefined);
    } catch {
      toast.error("Couldn't change the role. Please try again.");
    } finally {
      setSavingId(null);
    }
  }

  const users = query.data ?? [];
  const counts = countByTab(users);
  const visible = filterUsers(users, tab, search);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Users</h2>
          <p className="mt-1 text-sm text-muted-foreground">Everyone with access to EWork.</p>
        </div>
        <Button onClick={() => setCreating(true)}><Plus className="size-4" />Create user</Button>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as UserTab)}>
          <TabsList className="h-auto flex-wrap">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="gap-1.5">
                {t.label}<span className="rounded-full bg-secondary px-1.5 text-[11px] font-semibold text-muted-foreground">{query.isSuccess ? counts[t.value] : "–"}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative md:w-72">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" aria-label="Search users" className="pl-9" />
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            {query.error.message}
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Try again</Button>
          </AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <div className="space-y-2 rounded-xl border bg-card p-4 shadow-soft">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      ) : !visible.length ? (
        <div className="rounded-xl border bg-card px-6 py-12 text-center shadow-soft">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><UsersRound className="size-5" /></div>
          <h3 className="mt-4 font-display text-lg font-bold">{search.trim() ? "No users match your search" : "No users here yet"}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{search.trim() ? "Try a different name or email." : "Create a user to see them in this list."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Name</TableHead><TableHead className="hidden sm:table-cell">Email</TableHead><TableHead>Role</TableHead><TableHead className="hidden md:table-cell">Company</TableHead><TableHead className="hidden md:table-cell">Joined</TableHead><TableHead className="w-16 text-right">Actions</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="max-w-56"><p className="truncate font-medium">{u.full_name || u.email}</p><p className="truncate text-xs text-muted-foreground sm:hidden">{u.email}</p></TableCell>
                  <TableCell className="hidden max-w-64 truncate text-muted-foreground sm:table-cell">{u.email}</TableCell>
                  <TableCell><RoleBadge role={u.role} /></TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{u.company || "—"}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{fmt(u.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {u.id === profile!.id ? (
                      <span className="pr-1 text-xs font-medium text-muted-foreground">You</span>
                    ) : (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" disabled={savingId === u.id} aria-label={`Actions for ${u.full_name || u.email}`}>
                            {savingId === u.id ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel className="text-xs text-muted-foreground">Change role</DropdownMenuLabel>
                          {otherRoles(u.role).map((r) => (
                            <DropdownMenuItem key={r} onSelect={() => void changeRole(u, r)}>Make {roleDisplayLabel(r)}</DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onSelect={() => setDeleting(u)}><Trash2 className="size-4" />Delete user</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {creating && <CreateUserDialog onClose={() => setCreating(false)} onSaved={refresh} />}
      {deleting && <DeleteUserDialog user={deleting} onClose={() => setDeleting(null)} onDeleted={refresh} />}
    </div>
  );
}
