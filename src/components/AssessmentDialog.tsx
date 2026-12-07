import { useState } from "react";
import { format } from "date-fns";
import { Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { functionErrorMessage, parseAssessment, RECOMMENDATION_LABELS, scoreClasses, type Assessment } from "@/lib/assessment";
import { cn } from "@/lib/utils";

export function AssessmentDialog({ applicationId, candidateName, jobTitle, existing, onClose, onDone }: {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  existing: Assessment | null;
  onClose: () => void;
  onDone: () => Promise<void> | void;
}) {
  const [assessment, setAssessment] = useState<Assessment | null>(existing);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setError(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("assess-candidate", { body: { application_id: applicationId } });
      if (fnError) {
        setError(await functionErrorMessage(fnError, "Couldn't run the assessment. Please try again."));
        return;
      }
      const parsed = parseAssessment((data as { assessment?: unknown } | null)?.assessment);
      if (!parsed) {
        setError("The assessment came back in an unexpected format. Please try again.");
        return;
      }
      setAssessment(parsed);
      await onDone();
    } catch (err) {
      setError(await functionErrorMessage(err, "Couldn't run the assessment. Please try again."));
    } finally {
      setRunning(false);
    }
  }

  const assessedAt = assessment?.assessed_at ? new Date(assessment.assessed_at) : null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !running) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto bg-card sm:max-w-lg" onEscapeKeyDown={(e) => { if (running) e.preventDefault(); }} onInteractOutside={(e) => { if (running) e.preventDefault(); }}>
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold">AI review</DialogTitle>
          <DialogDescription>{candidateName} · {jobTitle}</DialogDescription>
        </DialogHeader>

        {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}

        {assessment ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className={cn("flex size-14 items-center justify-center rounded-xl text-2xl font-bold", scoreClasses(assessment.score))}>{assessment.score}</span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Match score</p>
                <Badge variant="outline" className="mt-1 rounded-full">{RECOMMENDATION_LABELS[assessment.recommendation]}</Badge>
              </div>
            </div>
            <p className="text-sm leading-6">{assessment.summary}</p>
            {assessment.strengths.length > 0 && (
              <div>
                <h3 className="text-sm font-bold">Strengths</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">{assessment.strengths.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            )}
            {assessment.gaps.length > 0 && (
              <div>
                <h3 className="text-sm font-bold">Gaps</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">{assessment.gaps.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            )}
            <p className="border-t pt-3 text-xs text-muted-foreground">
              AI-generated screening aid{assessment.model ? ` (${assessment.model})` : ""}
              {assessedAt && !Number.isNaN(assessedAt.getTime()) ? `, ${format(assessedAt, "MMM d, yyyy")}` : ""}. A person makes the hiring decision.
            </p>
          </div>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">
            Run an AI review to see how well this CV matches the job. It reads the PDF and compares it with the job description.
          </p>
        )}

        <div className="flex justify-end gap-2 border-t pt-5">
          <Button type="button" variant="outline" disabled={running} onClick={onClose}>Close</Button>
          <Button type="button" disabled={running} onClick={() => void run()}>
            {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {running ? "Reading the CV…" : assessment ? "Run again" : "Run AI review"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}