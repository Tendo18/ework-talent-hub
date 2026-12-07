import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps, type SearchSchemaInput } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery, useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BriefcaseBusiness, Plus, MoreHorizontal, Pencil, Archive, RotateCcw, ChevronLeft, ChevronRight, MapPin, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { RoleGate } from "@/components/RoleGate";
import { ErrorBox } from "@/components/FullScreenState";
import { JobEditor } from "@/components/JobEditor";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { jobsQueryOptions } from "@/lib/jobs-query";
import { JOBS_PAGE_SIZE, jobFilterSchema, jobMatchesFilter, jobDisplayStatus, type Job } from "@/lib/jobs";
import { setJobStatus } from "@/lib/jobs.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/jobs")({
  validateSearch: (search: SearchSchemaInput & { filter?: unknown; showRetired?: unknown; page?: unknown }) => ({
    filter: jobFilterSchema.catch(search["showRetired"] === true || search["showRetired"] === "true" ? "all" : "live").parse(search["filter"]),
    page: Math.min(100000, Math.max(1, Math.floor(Number(search["page"]) || 1))),
  }),
  loaderDeps: ({ search }) => ({ filter: search.filter, page: search.page }),
  loader: async ({ context, deps }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("Please sign in again to view jobs.");
    await context.queryClient.ensureQueryData(jobsQueryOptions(data.session.user.id, deps.filter, deps.page));
  },
  pendingMs: 0,
  pendingComponent: JobsSkeleton,
  errorComponent: JobsError,
  notFoundComponent: () => <ErrorBox title="Jobs not found" message="This jobs page is unavailable." />,
  head: () => ({ meta: [
    { title: "Jobs — EWork" },
    { name: "description", content: "Create and manage your team's job postings in EWork." },
    { property: "og:title", content: "Jobs — EWork" },
    { property: "og:description", content: "Create and manage your team's job postings in EWork." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: JobsPage,
});

function JobsError({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const boundary = useQueryErrorResetBoundary();
  return <ErrorBox title="Couldn't load jobs" message={error instanceof Error ? error.message : "Couldn't load jobs. Please try again."} action={<Button onClick={async () => { boundary.reset(); await queryClient.resetQueries({ queryKey: ["jobs"] }); await router.invalidate(); }}><RotateCcw className="size-4" />Try again</Button>} />;
}

function JobsSkeleton() {
  return <div className="space-y-6" role="status" aria-label="Loading jobs"><div className="flex justify-between gap-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-9 w-28" /></div><div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</div></div>;
}

function JobsPage() {
  const { profile } = useAuth();
  return <RoleGate allow={["admin", "recruiter"]}>{profile && <JobsContent userId={profile.id} isAdmin={profile.role === "admin"} />}</RoleGate>;
}

function dateLabel(value: string | null, fallback = "—") {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : format(date, "MMM d, yyyy");
}

function StatusBadge({ job, now }: { job: Job; now: number }) {
  const status = jobDisplayStatus(job, now);
  return <Badge variant="outline" className={cn("gap-1.5 rounded-full border-transparent px-2.5 py-0.5 text-xs", status === "Open" ? "bg-stage-hired-bg text-stage-hired-fg" : status === "Expired" ? "bg-stage-interview-bg text-stage-interview-fg" : "bg-secondary text-muted-foreground")}><span className="size-1.5 rounded-full bg-current" />{status}</Badge>;
}

function JobActions({ job, pending, onEdit, onStatus }: { job: Job; pending: boolean; onEdit: () => void; onStatus: () => void }) {
  return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" disabled={pending} aria-label={`Actions for ${job.title}`}>{pending ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={onEdit}><Pencil className="size-4" />Edit</DropdownMenuItem><DropdownMenuItem onSelect={onStatus}>{job.status === "closed" ? <RotateCcw className="size-4" /> : <Archive className="size-4" />}{job.status === "closed" ? "Reopen" : "Close"}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
}

function JobsContent({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { filter, page } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const { data, isFetching, error: refreshError } = useSuspenseQuery(jobsQueryOptions(userId, filter, page));
  const [editor, setEditor] = useState<{ job: Job | null } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const changeStatus = useServerFn(setJobStatus);
  const statusMutation = useMutation({
    mutationFn: changeStatus,
    onSuccess: async (_result, variables) => {
      toast.success(variables.data.status === "closed" ? "Job closed" : "Job reopened");
      await queryClient.invalidateQueries({ queryKey: ["jobs", userId] });
      if (page !== 1) await navigate({ search: { filter, page: 1 } });
    },
  });
  const jobs = data.jobs.filter((job) => jobMatchesFilter(job, filter, now));
  const copy = {
    live: { heading: "Live jobs", description: "Live job postings", empty: "No live jobs yet", emptyDescription: "Your open opportunities will appear here." },
    retired: { heading: "Closed and expired jobs", description: "Closed and expired job postings", empty: "No closed or expired jobs", emptyDescription: "Your closed and expired opportunities will appear here." },
    all: { heading: "All jobs", description: "Your team's job postings", empty: "No jobs yet", emptyDescription: "A new opportunity is the first step." },
  }[filter];
  const pages = Math.max(1, Math.ceil(data.total / JOBS_PAGE_SIZE));
  const newJob = () => { statusMutation.reset(); setEditor({ job: null }); };
  const actions = (job: Job) => <JobActions job={job} pending={statusMutation.isPending} onEdit={() => { statusMutation.reset(); setEditor({ job }); }} onStatus={() => statusMutation.mutate({ data: { id: job.id, status: job.status === "closed" ? "open" : "closed" } })} />;

  return (
    <section className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold">{copy.heading}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{copy.description}</p>
        </div>
        <Button onClick={newJob}><Plus className="size-4" />New job</Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <span className="text-sm font-medium text-muted-foreground">
          {data.total} {data.total === 1 ? "job" : "jobs"}
          {isFetching && <Loader2 className="ml-2 inline size-3.5 animate-spin" aria-label="Refreshing jobs" />}
        </span>
        <Tabs value={filter} onValueChange={(value) => { const selected = jobFilterSchema.safeParse(value); if (!selected.success) return; statusMutation.reset(); void navigate({ search: { filter: selected.data, page: 1 } }); }}>
          <TabsList aria-label="Filter jobs">
            <TabsTrigger value="live">Live</TabsTrigger>
            <TabsTrigger value="retired">Closed and expired</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {(statusMutation.error || refreshError) && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{statusMutation.error?.message || "Couldn't refresh jobs. Please try again."}</AlertDescription>
          {refreshError && <Button variant="outline" size="sm" className="mt-3" onClick={() => void queryClient.invalidateQueries({ queryKey: ["jobs", userId] })}>Try again</Button>}
        </Alert>
      )}

      {!jobs.length ? (
        <div className="flex min-h-80 flex-col items-center justify-center py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><BriefcaseBusiness className="size-5" /></div>
          <h3 className="mt-5 font-display text-xl font-bold">
            {page > 1 ? `No ${filter === "all" ? "jobs" : filter === "live" ? "live jobs" : "closed or expired jobs"} on this page` : copy.empty}
          </h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">{copy.emptyDescription}</p>
          <Button className="mt-6" onClick={newJob}><Plus className="size-4" />Create your first job</Button>
          {page > 1 && <Button variant="link" className="mt-2" onClick={() => void navigate({ search: { filter, page: 1 } })}>Back to first page</Button>}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-secondary/50 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Title</th>
                  <th className="px-3 py-3 font-medium">Location</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Deadline</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  {isAdmin && <th className="px-3 py-3 font-medium">Owner</th>}
                  <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-secondary/30">
                    <td className="max-w-64 px-5 py-4 font-semibold">
                      <span className="line-clamp-2 break-words">{job.title}</span>
                      {job.company && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{job.company}</span>}
                    </td>
                    <td className="max-w-44 px-3 py-4 text-muted-foreground"><span className="line-clamp-2 break-words">{job.location || "—"}</span></td>
                    <td className="px-3 py-4"><StatusBadge job={job} now={now} /></td>
                    <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{dateLabel(job.closes_at, "No deadline")}</td>
                    <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{dateLabel(job.created_at)}</td>
                    {isAdmin && <td className="max-w-48 px-3 py-4"><span className="line-clamp-2 break-words">{job.owner?.full_name || job.owner?.email || "—"}</span></td>}
                    <td className="px-3 py-4">{actions(job)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {jobs.map((job) => (
              <article key={job.id} className="min-w-0 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words font-display text-base font-bold">{job.title}</h3>
                  {actions(job)}
                </div>
                <p className="mt-1 flex items-start gap-1.5 break-words text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  {[job.company, job.location].filter(Boolean).join(" · ") || "No location"}
                </p>
                <div className="mt-4"><StatusBadge job={job} now={now} /></div>
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                  <div><dt className="text-muted-foreground">Deadline</dt><dd className="mt-1 font-medium">{dateLabel(job.closes_at, "No deadline")}</dd></div>
                  <div><dt className="text-muted-foreground">Created</dt><dd className="mt-1 font-medium">{dateLabel(job.created_at)}</dd></div>
                  {isAdmin && (
                    <div className="col-span-2"><dt className="text-muted-foreground">Owner</dt><dd className="mt-1 break-words font-medium">{job.owner?.full_name || job.owner?.email || "—"}</dd></div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        </>
      )}

      {(pages > 1 || page > 1) && (
        <div className="flex items-center justify-between border-t pt-4">
          <span className="text-xs text-muted-foreground">Page {page} of {Math.max(page, pages)}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} aria-label="Previous page" onClick={() => void navigate({ search: { filter, page: page - 1 } })}><ChevronLeft className="size-4" /></Button>
            <Button variant="outline" size="icon" disabled={page >= pages} aria-label="Next page" onClick={() => void navigate({ search: { filter, page: page + 1 } })}><ChevronRight className="size-4" /></Button>
          </div>
        </div>
      )}

      {editor && <JobEditor job={editor.job} onClose={() => setEditor(null)} onSaved={async (retired) => { toast.success(editor.job ? "Job updated" : "Job created"); await queryClient.invalidateQueries({ queryKey: ["jobs", userId] }); await navigate({ search: { filter: filter === "live" && retired ? "all" : filter, page: 1 } }); }} />}
    </section>
  );
}