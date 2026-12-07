import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { FileText, MapPin } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { ErrorBox } from "@/components/FullScreenState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { listMyApplications } from "@/lib/candidate.functions";
import { CANDIDATE_STAGE_LABELS } from "@/lib/candidate";
import { boardStageSchema, type BoardStage } from "@/lib/board";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/my-applications")({
  head: () => ({
    meta: [
      { title: "My applications — EWork" },
      { name: "description", content: "Track your job applications in EWork." },
      { property: "og:title", content: "My applications — EWork" },
      { property: "og:description", content: "Track your job applications in EWork." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <RoleGate allow={["job_seeker"]}><MyApplicationsPage /></RoleGate>,
});

const STAGE_STYLES: Record<BoardStage, string> = {
  applied: "bg-stage-applied-bg text-stage-applied-fg",
  screening: "bg-stage-screening-bg text-stage-screening-fg",
  interview: "bg-stage-interview-bg text-stage-interview-fg",
  offer: "bg-stage-offer-bg text-stage-offer-fg",
  hired: "bg-stage-hired-bg text-stage-hired-fg",
  rejected: "bg-stage-rejected-bg text-stage-rejected-fg",
};

function MyApplicationsPage() {
  const { profile } = useAuth();
  const userId = profile?.id ?? "";
  const fetchApps = useServerFn(listMyApplications);
  const query = useQuery({ queryKey: ["my-applications", userId], queryFn: () => fetchApps(), enabled: !!userId });

  if (query.isPending) return <div className="space-y-3" role="status" aria-label="Loading your applications">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;
  if (query.isError) return <ErrorBox title="Couldn't load your applications" message={query.error.message} action={<Button size="sm" onClick={() => void query.refetch()}>Try again</Button>} />;

  if (!query.data.length) return <div className="mx-auto mt-10 max-w-md rounded-xl border bg-card px-6 py-12 text-center shadow-soft">
    <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><FileText className="size-5" /></div>
    <h2 className="mt-5 font-display text-xl font-bold">No applications yet</h2>
    <p className="mt-2 text-sm text-muted-foreground">When you apply for a job, you can follow its progress here.</p>
    <Button asChild className="mt-6"><Link to="/open-jobs">Browse open jobs</Link></Button>
  </div>;

  return <div className="space-y-5">
    <div>
      <h2 className="font-display text-2xl font-bold tracking-tight">My applications</h2>
      <p className="mt-1 text-sm text-muted-foreground">Your applications and where they stand.</p>
    </div>
    <ul className="space-y-3">
      {query.data.map((app) => {
        const parsed = boardStageSchema.safeParse(app.stage);
        const stage = parsed.success ? parsed.data : null;
        const date = app.created_at ? new Date(app.created_at) : null;
        return <li key={app.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-display font-bold">{app.job?.title ?? "Job no longer listed"}</h3>
            {app.job?.company && <p className="text-sm font-medium text-muted-foreground">{app.job.company}</p>}
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{app.job?.location || "Location not specified"}</span>
              {date && !Number.isNaN(date.getTime()) && <span>Applied {format(date, "MMM d, yyyy")}</span>}
            </p>
          </div>
          <Badge className={cn("shrink-0 self-start rounded-full border-transparent px-3 py-1 sm:self-center", stage ? STAGE_STYLES[stage] : "bg-secondary text-foreground")}>
            {stage ? CANDIDATE_STAGE_LABELS[stage] : app.stage}
          </Badge>
        </li>;
      })}
    </ul>
  </div>;
}