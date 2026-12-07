import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/lib/auth";
import { addCandidateSchema, type BoardJob } from "@/lib/board";
import { addCandidate } from "@/lib/board.functions";
import { cvFileError, removeCv, uploadCv } from "@/lib/cv";

export function CandidateDialog({ jobs, onClose, onSaved }: {
  jobs: BoardJob[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { profile } = useAuth();
  const [jobId, setJobId] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);
  const save = useServerFn(addCandidate);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await onSaved();
      onClose();
    },
  });
  const busy = uploading || mutation.isPending;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = addCandidateSchema.safeParse({ job_id: jobId, full_name: fullName, email, linkedin_url: linkedinUrl });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0]?.message ?? "Please check the candidate details.");
      return;
    }
    const cvProblem = cvFile ? cvFileError(cvFile) : null;
    if (cvProblem) { setValidation(cvProblem); return; }
    if (!profile) { setValidation("Please sign in again."); return; }
    setValidation(null);

    // Upload first, then save the candidate with the file's path.
    let cvPath: string | null = null;
    if (cvFile) {
      setUploading(true);
      try {
        cvPath = await uploadCv(profile.id, cvFile);
      } catch (err) {
        setValidation(err instanceof Error ? err.message : "Couldn't upload the CV. Please try again.");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    // If the candidate is not saved (for example a duplicate), remove the file we just uploaded.
    mutation.mutate(
      { data: { ...parsed.data, cv_path: cvPath } },
      { onError: () => { if (cvPath) void removeCv(cvPath); } },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="bg-card sm:max-w-md" onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold">Add candidate</DialogTitle>
          <DialogDescription>Add someone to a job's applied stage.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          {(validation || mutation.error) && <Alert variant="destructive" role="alert"><AlertDescription>{validation || mutation.error?.message}</AlertDescription></Alert>}
          {!jobs.length && <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">No jobs are available yet. Create a job before adding a candidate.</p>}
          <fieldset disabled={busy} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="candidate-job">Job <span className="text-destructive">*</span></Label>
              <Select value={jobId} onValueChange={setJobId}>
                <SelectTrigger id="candidate-job" className="w-full"><SelectValue placeholder="Choose a job" /></SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => <SelectItem key={job.id} value={job.id}>{job.title}{job.status === "closed" ? " (closed)" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-name">Full name <span className="text-destructive">*</span></Label>
              <Input id="candidate-name" required autoFocus value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Ada Okafor" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-email">Email <span className="text-destructive">*</span></Label>
              <Input id="candidate-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ada@example.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-linkedin">LinkedIn URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="candidate-linkedin" type="url" value={linkedinUrl} onChange={(event) => setLinkedinUrl(event.target.value)} placeholder="https://www.linkedin.com/in/…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-cv">CV <span className="font-normal text-muted-foreground">(PDF, up to 5 MB, optional)</span></Label>
              <Input id="candidate-cv" type="file" accept="application/pdf,.pdf" onChange={(event) => setCvFile(event.target.files?.[0] ?? null)} />
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 border-t pt-5">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || !jobs.length}>{busy && <Loader2 className="size-4 animate-spin" />}{busy ? "Adding…" : "Add candidate"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}