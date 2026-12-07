import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/lib/auth";
import { applySchema, type OpenJob } from "@/lib/candidate";
import { applyToJob } from "@/lib/candidate.functions";
import { cvFileError, removeCv, uploadCv } from "@/lib/cv";

export function ApplyDialog({ job, defaultName, email, onClose, onApplied }: {
  job: OpenJob; defaultName: string; email: string; onClose: () => void; onApplied: (jobId: string) => void;
}) {
  const { profile } = useAuth();
  const [fullName, setFullName] = useState(defaultName);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);
  const apply = useServerFn(applyToJob);
  const mutation = useMutation({ mutationFn: apply, onSuccess: (r) => { onApplied(r.job_id); onClose(); } });
  const busy = uploading || mutation.isPending;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = applySchema.safeParse({ job_id: job.id, full_name: fullName, linkedin_url: linkedinUrl });
    if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? "Please check your details."); return; }
    const cvProblem = cvFile ? cvFileError(cvFile) : null;
    if (cvProblem) { setValidation(cvProblem); return; }
    if (!profile) { setValidation("Please sign in again."); return; }
    setValidation(null);

    // Upload first, then send the application with the file's path.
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

    // If the application is rejected (for example a duplicate), remove the file we just uploaded.
    mutation.mutate(
      { data: { ...parsed.data, cv_path: cvPath } },
      { onError: () => { if (cvPath) void removeCv(cvPath); } },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="bg-card sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold">Apply for {job.title}</DialogTitle>
          <DialogDescription>Your application goes straight to the hiring team.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          {(validation || mutation.error) && <Alert variant="destructive" role="alert"><AlertDescription>{validation || mutation.error?.message}</AlertDescription></Alert>}
          <fieldset disabled={busy} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apply-name">Full name <span className="text-destructive">*</span></Label>
              <Input id="apply-name" required autoFocus value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apply-email">Email</Label>
              <Input id="apply-email" value={email} readOnly className="bg-secondary text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apply-linkedin">LinkedIn URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="apply-linkedin" type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://www.linkedin.com/in/…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apply-cv">CV <span className="font-normal text-muted-foreground">(PDF, up to 5 MB, optional)</span></Label>
              <Input id="apply-cv" type="file" accept="application/pdf,.pdf" onChange={(e) => setCvFile(e.target.files?.[0] ?? null)} />
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Submit application</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}