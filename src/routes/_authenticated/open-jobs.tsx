import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { CalendarClock, Check, MapPin, Search, SearchX } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { ErrorBox } from "@/components/FullScreenState";
import { ApplyDialog } from "@/components/ApplyDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { listOpenJobs } from "@/lib/candidate.functions";
import { searchOpenJobs, type OpenJob } from "@/lib/candidate";

export const Route = createFileRoute("/_authenticated/open-jobs")({
  head: () => ({
    meta: [
      { title: "Open jobs — EWork" },
      { name: "description", content: "Browse open roles and apply in EWork." },
      { property: "og:title", content: "Open jobs — EWork" },
      { property: "og:description", content: "Browse open roles and apply in EWork." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <RoleGate allow={["job_seeker"]}><OpenJobsPage /></RoleGate>,
});

type Data = { jobs: OpenJob[]; appliedJobIds: string[] };

function deadline(value: string | null) {
  if (!value) return "No deadline";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "No deadline" : `Closes ${format(d, "MMM d, yyyy")}`;
}

function OpenJobsPage() {
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const queryKey = ["open-jobs", userId] as const;
  const fetchJobs = useServerFn(listOpenJobs);
  const qc = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => fetchJobs(), enabled: !!userId });
  const [search, setSearch] = useState("");
  const [applying, setApplying] = useState<OpenJob | null>(null);
  const [reading, setReading] = useState<OpenJob | null>(null);

  function markApplied(jobId: string) {
    qc.setQueryData<Data>(queryKey, (c) => c ? { ...c, appliedJobIds: [...c.appliedJobIds, jobId] } : c);
    void qc.invalidateQueries({ queryKey: ["my-applications", userId] });
    toast.success("Application sent");
  }

  if (query.isPending) return <div className="space-y-4" role="status" aria-label="Loading open jobs"><Skeleton className="h-10 w-full max-w-sm" />{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}</div>;
  if (query.isError) return <ErrorBox title="Couldn't load open jobs" message={query.error.message} action={<Button size="sm" onClick={() => void query.refetch()}>Try again</Button>} />;

  const applied = new Set(query.data.appliedJobIds);
  const jobs = searchOpenJobs(query.data.jobs, search);

  return <div className="space-y-5">
    <div>
      <h2 className="font-display text-2xl font-bold tracking-tight">Open jobs</h2>
      <p className="mt-1 text-sm text-muted-foreground">Find a role that fits and apply in a minute.</p>
    </div>
    <div className="relative max-w-sm">
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, company or location" className="pl-9" aria-label="Search jobs" />
    </div>
    {jobs.length === 0 ? (
      <div className="rounded-xl border bg-card px-6 py-12 text-center shadow-soft">
        <SearchX className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">{query.data.jobs.length ? "No jobs match your search." : "There are no open jobs right now. Check back soon."}</p>
      </div>
    ) : (
      <div className="grid gap-4 md:grid-cols-2">
        {jobs.map((job) => <article key={job.id} className="flex flex-col rounded-xl border bg-card p-5 shadow-soft">
          <h3 className="font-display text-lg font-bold leading-6">{job.title}</h3>
          {job.company && <p className="mt-0.5 text-sm font-medium text-muted-foreground">{job.company}</p>}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{job.location || "Location not specified"}</span>
            <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-4" />{deadline(job.closes_at)}</span>
          </div>
          {job.description && <>
            <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-6">{job.description}</p>
            <button type="button" onClick={() => setReading(job)} className="mt-1 self-start rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Read full description</button>
          </>}
          <div className="mt-auto flex justify-end pt-4">
            {applied.has(job.id)
              ? <Badge className="gap-1 rounded-full border-transparent bg-stage-hired-bg px-3 py-1 text-stage-hired-fg"><Check className="size-3.5" />Applied</Badge>
              : <Button size="sm" onClick={() => setApplying(job)}>Apply</Button>}
          </div>
        </article>)}
      </div>
    )}
    {reading && <Dialog open onOpenChange={(o) => { if (!o) setReading(null); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto bg-card sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold">{reading.title}</DialogTitle>
          <DialogDescription>{reading.company ? `${reading.company} · ` : ""}{reading.location || "Location not specified"} · {deadline(reading.closes_at)}</DialogDescription>
        </DialogHeader>
        <p className="whitespace-pre-line text-sm leading-6">{reading.description}</p>
        {!applied.has(reading.id) && <div className="flex justify-end"><Button size="sm" onClick={() => { setApplying(reading); setReading(null); }}>Apply</Button></div>}
      </DialogContent>
    </Dialog>}
    {applying && profile && <ApplyDialog job={applying} defaultName={profile.full_name ?? ""} email={profile.email} onClose={() => setApplying(null)} onApplied={markApplied} />}
  </div>;
}