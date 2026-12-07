import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useQueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check, FileText, Linkedin, Loader2, MoreHorizontal, Plus, RotateCcw, Search, SearchX, Sparkles, UsersRound } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { RoleGate } from "@/components/RoleGate";
import { AssessmentDialog } from "@/components/AssessmentDialog";
import { CandidateDialog } from "@/components/CandidateDialog";
import { ErrorBox } from "@/components/FullScreenState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { parseAssessment, scoreClasses, type Assessment } from "@/lib/assessment";
import { useAuth } from "@/lib/auth";
import { boardQueryOptions } from "@/lib/board-query";
import { setCandidateStage } from "@/lib/board.functions";
import { BOARD_STAGES, STAGE_LABELS, filterCandidates, moveCandidateInBoard, type BoardCandidate, type BoardData, type BoardStage } from "@/lib/board";
import { openCv } from "@/lib/cv";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/board")({
  loader: async ({ context }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("Please sign in again to view the board.");
    await context.queryClient.ensureQueryData(boardQueryOptions(data.session.user.id));
  },
  pendingMs: 0,
  pendingComponent: BoardSkeleton,
  errorComponent: BoardError,
  notFoundComponent: () => <ErrorBox title="Board not found" message="This hiring board is unavailable." />,
  head: () => ({
    meta: [
      { title: "Board — EWork" },
      { name: "description", content: "Move candidates through your EWork hiring pipeline." },
      { property: "og:title", content: "Board — EWork" },
      { property: "og:description", content: "Move candidates through your EWork hiring pipeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BoardPage,
});

const STAGE_STYLES: Record<BoardStage, string> = {
  applied: "bg-stage-applied-bg text-stage-applied-fg",
  screening: "bg-stage-screening-bg text-stage-screening-fg",
  interview: "bg-stage-interview-bg text-stage-interview-fg",
  offer: "bg-stage-offer-bg text-stage-offer-fg",
  hired: "bg-stage-hired-bg text-stage-hired-fg",
  rejected: "bg-stage-rejected-bg text-stage-rejected-fg",
};

function BoardError({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const boundary = useQueryErrorResetBoundary();
  return <ErrorBox title="Couldn't load the board" message={error instanceof Error ? error.message : "Couldn't load the board. Please try again."} action={<Button onClick={async () => { boundary.reset(); await queryClient.resetQueries({ queryKey: ["board"] }); await router.invalidate(); }}><RotateCcw className="size-4" />Try again</Button>} />;
}

function BoardSkeleton() {
  return <div className="space-y-6" role="status" aria-label="Loading hiring board"><div className="flex justify-between gap-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-9 w-32" /></div><Skeleton className="h-20 w-full rounded-xl" /><div className="overflow-hidden"><div className="grid min-w-[72rem] grid-cols-6 gap-3">{BOARD_STAGES.map((stage) => <div key={stage} className="space-y-3 rounded-xl border p-3"><Skeleton className="h-9 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>)}</div></div></div>;
}

function BoardPage() {
  const { profile } = useAuth();
  return <RoleGate allow={["admin", "recruiter"]}>{profile && <BoardContent userId={profile.id} />}</RoleGate>;
}

function dateLabel(value: string | null) {
  if (!value) return "No date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No date" : format(date, "MMM d, yyyy");
}

function CandidateCard({ candidate, jobTitle, assessment, pending, disabled, onMove, onAssess }: {
  candidate: BoardCandidate;
  jobTitle: string;
  assessment: Assessment | null;
  pending: boolean;
  disabled: boolean;
  onMove: (stage: BoardStage) => void;
  onAssess: () => void;
}) {
  const cvPath = candidate.cv_path ?? null;
  return <article className="rounded-lg border bg-card p-3 transition-shadow duration-150 hover:shadow-soft">
    <div className="flex items-start justify-between gap-2">
      <h3 className="min-w-0 break-words font-display text-sm font-bold leading-5">{candidate.full_name}</h3>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="-mr-1 -mt-1 size-7 shrink-0" disabled={disabled} aria-label={`Move ${candidate.full_name}`}>{pending ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {BOARD_STAGES.map((stage) => <DropdownMenuItem key={stage} disabled={candidate.stage === stage} onSelect={() => onMove(stage)} className="justify-between"><span className="flex items-center gap-2"><span className={cn("size-2 rounded-full", STAGE_STYLES[stage])} />{STAGE_LABELS[stage]}</span>{candidate.stage === stage && <Check className="size-4" />}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-muted-foreground">{jobTitle}</p>
    <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-1">
        {candidate.linkedin_url && <a href={candidate.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex size-7 items-center justify-center rounded-md text-primary hover:bg-primary-soft" aria-label={`Open ${candidate.full_name}'s LinkedIn profile`} title="LinkedIn profile"><Linkedin className="size-4" /></a>}
        {cvPath && <button type="button" onClick={() => { openCv(cvPath).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't open this CV.")); }} className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`View ${candidate.full_name}'s CV`} title="View CV"><FileText className="size-4" />CV</button>}
        {cvPath && <button type="button" onClick={onAssess} className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`AI review for ${candidate.full_name}`} title="AI review of the CV"><Sparkles className="size-4" />{assessment ? <span className={cn("rounded-full px-1.5 text-[11px] font-bold", scoreClasses(assessment.score))}>{assessment.score}</span> : "AI"}</button>}
      </div>
      <time dateTime={candidate.created_at ?? undefined}>{dateLabel(candidate.created_at)}</time>
    </div>
  </article>;
}

function BoardContent({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data, error: refreshError } = useSuspenseQuery(boardQueryOptions(userId));
  const [jobFilter, setJobFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [assessing, setAssessing] = useState<BoardCandidate | null>(null);
  const move = useServerFn(setCandidateStage);
  const queryKey = ["board", userId] as const;

  // AI assessments live in application_private. The database rules decide which rows this user can read.
  const assessmentsQuery = useQuery({
    queryKey: ["assessments", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("application_private")
        .select("application_id,ai_assessment")
        .not("ai_assessment", "is", null)
        .limit(1000);
      if (error) throw new Error("Couldn't load AI assessments.");
      const byApplication = new Map<string, Assessment>();
      for (const row of rows ?? []) {
        const parsed = parseAssessment(row.ai_assessment);
        if (parsed) byApplication.set(row.application_id, parsed);
      }
      return byApplication;
    },
  });
  const assessments = assessmentsQuery.data;

  const moveMutation = useMutation({
    mutationFn: move,
    onMutate: async ({ data: input }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BoardData>(queryKey);
      queryClient.setQueryData<BoardData>(queryKey, (current) => current ? moveCandidateInBoard(current, input.id, input.stage) : current);
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error(error instanceof Error ? error.message : "Couldn't move this candidate. Please try again.");
    },
    onSuccess: () => toast.success("Candidate moved"),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const jobTitles = new Map(data.jobs.map((job) => [job.id, job.title]));
  const filteredCandidates = filterCandidates(data.candidates, jobFilter, search);
  const filtersActive = jobFilter !== "all" || Boolean(search.trim());

  return <section className="min-w-0 space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="font-display text-2xl font-bold">Hiring pipeline</h2><p className="mt-1 text-sm text-muted-foreground">Move candidates through every stage, from application to decision.</p></div>
      <Button onClick={() => setAdding(true)}><Plus className="size-4" />Add candidate</Button>
    </div>

    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 md:flex-row md:items-center">
      <div className="w-full md:w-64">
        <Select value={jobFilter} onValueChange={setJobFilter}>
          <SelectTrigger className="w-full" aria-label="Filter by job"><SelectValue placeholder="All jobs" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jobs</SelectItem>
            {data.jobs.map((job) => <SelectItem key={job.id} value={job.id}>{job.title}{job.status === "closed" ? " (closed)" : ""}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="relative w-full md:max-w-sm md:flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email…" aria-label="Search candidates by name or email" className="pl-9" />
      </div>
      <p className="text-sm font-medium text-muted-foreground md:ml-auto md:whitespace-nowrap" aria-live="polite">{filteredCandidates.length} {filteredCandidates.length === 1 ? "candidate" : "candidates"}{filtersActive ? ` of ${data.candidates.length}` : " shown"}</p>
    </div>

    {refreshError && <Alert variant="destructive" role="alert"><AlertDescription>Couldn't refresh the board. Your latest saved changes are still shown.</AlertDescription><Button variant="outline" size="sm" className="mt-3" onClick={() => void queryClient.invalidateQueries({ queryKey })}>Try again</Button></Alert>}

    {!data.candidates.length ? <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border bg-card px-6 py-12 text-center"><div className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><UsersRound className="size-5" /></div><h3 className="mt-5 font-display text-xl font-bold">No candidates yet</h3><p className="mt-2 max-w-sm text-sm text-muted-foreground">Add your first candidate to start building your hiring pipeline.</p><Button className="mt-6" onClick={() => setAdding(true)}><Plus className="size-4" />Add your first candidate</Button></div> : !filteredCandidates.length ? <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border bg-card px-6 py-12 text-center"><SearchX className="size-6 text-muted-foreground" /><h3 className="mt-4 font-display text-lg font-bold">No candidates match these filters</h3><p className="mt-2 text-sm text-muted-foreground">Try another job, name, or email.</p><Button variant="outline" className="mt-5" onClick={() => { setJobFilter("all"); setSearch(""); }}>Clear filters</Button></div> : <div className="overflow-x-auto pb-3">
      <div className="grid min-w-[72rem] grid-cols-6 items-start gap-3">
        {BOARD_STAGES.map((stage) => {
          const stageCandidates = filteredCandidates.filter((candidate) => candidate.stage === stage);
          return <section key={stage} className="rounded-xl border bg-secondary/40" aria-labelledby={`stage-${stage}`}>
            <header className={cn("m-2 flex items-center justify-between gap-2 rounded-lg px-3 py-2.5", STAGE_STYLES[stage])}><h3 id={`stage-${stage}`} className="text-sm font-bold">{STAGE_LABELS[stage]}</h3><span className="rounded-full border border-current/10 px-2 py-0.5 text-xs font-bold">{stageCandidates.length}</span></header>
            <div className="min-h-40 space-y-2 p-2 pt-0">
              {stageCandidates.length ? stageCandidates.map((candidate) => <CandidateCard key={candidate.id} candidate={candidate} jobTitle={jobTitles.get(candidate.job_id) ?? "Unavailable job"} assessment={assessments?.get(candidate.id) ?? null} pending={moveMutation.isPending && moveMutation.variables?.data.id === candidate.id} disabled={moveMutation.isPending} onMove={(nextStage) => moveMutation.mutate({ data: { id: candidate.id, stage: nextStage } })} onAssess={() => setAssessing(candidate)} />) : <div className="flex min-h-28 items-center justify-center rounded-lg border border-dashed px-3 text-center text-xs text-muted-foreground">No candidates</div>}
            </div>
          </section>;
        })}
      </div>
    </div>}

    {adding && <CandidateDialog jobs={data.jobs} onClose={() => setAdding(false)} onSaved={async () => { await queryClient.invalidateQueries({ queryKey }); toast.success("Candidate added"); }} />}
    {assessing && <AssessmentDialog applicationId={assessing.id} candidateName={assessing.full_name} jobTitle={jobTitles.get(assessing.job_id) ?? "this job"} existing={assessments?.get(assessing.id) ?? null} onClose={() => setAssessing(null)} onDone={() => queryClient.invalidateQueries({ queryKey: ["assessments", userId] })} />}
  </section>;
}