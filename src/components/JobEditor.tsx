import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { CalendarIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { deadlineAtEndOfDay, type Job } from "@/lib/jobs";
import { saveJob } from "@/lib/jobs.functions";
import { useAuth } from "@/lib/auth";

export function JobEditor({ job, onClose, onSaved }: { job: Job | null; onClose: () => void; onSaved: (retired: boolean) => Promise<void> }) {
  const [title, setTitle] = useState(job?.title ?? "");
  const [location, setLocation] = useState(job?.location ?? "");
  const { profile } = useAuth();
  const [company, setCompany] = useState(job ? (job.company ?? ""): (profile?.company ?? ""));
  const [description, setDescription] = useState(job?.description ?? "");
  const [date, setDate] = useState<Date | undefined>(job?.closes_at ? new Date(job.closes_at) : undefined);
  const [deadlineChanged, setDeadlineChanged] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);
  const save = useServerFn(saveJob);
  const mutation = useMutation({ mutationFn: save, onSuccess: async (_result, variables) => {
    const deadline = variables.data.closes_at;
    await onSaved(job?.status === "closed" || Boolean(deadline && new Date(deadline).getTime() <= Date.now()));
    onClose();
  } });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) { setValidation("Enter a job title."); return; }
    setValidation(null);
    mutation.mutate({ data: {
      ...(job ? { id: job.id } : {}), title: title.trim(), company, location, description,
      closes_at: job && !deadlineChanged ? job.closes_at : deadlineAtEndOfDay(date),
    } });
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col gap-6 overflow-y-auto bg-card sm:max-w-lg" onEscapeKeyDown={(e) => { if (mutation.isPending) e.preventDefault(); }} onInteractOutside={(e) => { if (mutation.isPending) e.preventDefault(); }}>
        <SheetHeader className="pr-8 text-left">
          <SheetTitle className="font-display text-xl font-bold">{job ? "Edit job" : "New job"}</SheetTitle>
          <SheetDescription>{job ? job.title : "A new opportunity for your next great hire."}</SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-1 flex-col gap-6">
          {(validation || mutation.error) && <Alert variant="destructive" role="alert"><AlertDescription>{validation || mutation.error?.message}</AlertDescription></Alert>}
          <fieldset disabled={mutation.isPending} className="space-y-5">
            <div className="space-y-2"><Label htmlFor="job-title">Title <span className="text-destructive">*</span></Label><Input id="job-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Product Designer" autoFocus /></div>
            <div className="space-y-2"><Label htmlFor="job-company">Company</Label><Input id="job-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Acme Ltd" /><p className="text-xs text-muted-foreground">Shown to candidates browsing open jobs.</p></div>
            <div className="space-y-2"><Label htmlFor="job-location">Location</Label><Input id="job-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Lagos, Nigeria · Hybrid" /></div>
            <div className="space-y-2"><Label htmlFor="job-description">Description</Label><Textarea id="job-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="About the role, responsibilities, and requirements…" className="min-h-48 resize-y" /></div>
            <div className="space-y-2">
              <Label htmlFor="job-deadline">Deadline <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <div className="flex gap-2">
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild><Button id="job-deadline" type="button" variant="outline" className="min-w-0 flex-1 justify-start font-normal"><CalendarIcon className="size-4 text-muted-foreground" />{date ? format(date, "PPP") : "No deadline"}</Button></PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={date} {...(date ? { defaultMonth: date } : {})} onSelect={(selected) => { setDate(selected); setDeadlineChanged(true); setCalendarOpen(false); }} autoFocus className="pointer-events-auto p-3" /></PopoverContent>
                </Popover>
                {date && <Button type="button" variant="ghost" size="icon" aria-label="Remove deadline" title="Remove deadline" onClick={() => { setDate(undefined); setDeadlineChanged(true); }}><X className="size-4" /></Button>}
              </div>
            </div>
          </fieldset>
          <div className="mt-auto flex justify-end gap-2 border-t pt-5">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending && <Loader2 className="size-4 animate-spin" />}{mutation.isPending ? "Saving…" : job ? "Save changes" : "Create job"}</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
