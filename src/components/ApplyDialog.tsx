import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { applySchema, type OpenJob } from "@/lib/candidate";
import { applyToJob } from "@/lib/candidate.functions";

export function ApplyDialog({ job, defaultName, email, onClose, onApplied }: {
  job: OpenJob; defaultName: string; email: string; onClose: () => void; onApplied: (jobId: string) => void;
}) {
  const [fullName, setFullName] = useState(defaultName);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [validation, setValidation] = useState<string | null>(null);
  const apply = useServerFn(applyToJob);
  const mutation = useMutation({ mutationFn: apply, onSuccess: (r) => { onApplied(r.job_id); onClose(); } });

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = applySchema.safeParse({ job_id: job.id, full_name: fullName, linkedin_url: linkedinUrl });
    if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? "Please check your details."); return; }
    setValidation(null);
    mutation.mutate({ data: parsed.data });
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !mutation.isPending) onClose(); }}>
      <DialogContent className="bg-card sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold">Apply for {job.title}</DialogTitle>
          <DialogDescription>Your application goes straight to the hiring team.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          {(validation || mutation.error) && <Alert variant="destructive" role="alert"><AlertDescription>{validation || mutation.error?.message}</AlertDescription></Alert>}
          <fieldset disabled={mutation.isPending} className="space-y-4">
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
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending && <Loader2 className="size-4 animate-spin" />}Submit application</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
