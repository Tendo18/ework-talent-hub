import { useState, type FormEvent } from "react";
import { Check, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { roleDisplayLabel, type Role } from "@/lib/auth";
import { createUserSchema, generatePassword, invokeErrorMessage, ROLES } from "@/lib/users";

export function CreateUserDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = createUserSchema.safeParse({ full_name: fullName, email, role, company, password });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check the details."); return; }
    setError(null);
    setPending(true);
    try {
      const { error: fnError } = await supabase.functions.invoke("create-user", { body: parsed.data });
      if (fnError) { setError(await invokeErrorMessage(fnError)); return; }
      toast.success(`${parsed.data.full_name} was created`);
      await onSaved().catch(() => undefined);
      setCreated({ email: parsed.data.email, password: parsed.data.password });
    } catch (e) {
      setError(await invokeErrorMessage(e));
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(`Email: ${created.email}\nTemporary password: ${created.password}`);
      setCopied(true);
      toast.success("Sign-in details copied");
    } catch { toast.error("Couldn't copy. Please copy the details manually."); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="bg-card sm:max-w-md" onEscapeKeyDown={(e) => { if (pending) e.preventDefault(); }} onInteractOutside={(e) => { if (pending) e.preventDefault(); }}>
        {created ? (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-xl font-bold">User created</DialogTitle>
              <DialogDescription>Share these sign-in details now. The password won't be shown again.</DialogDescription>
            </DialogHeader>
            <dl className="space-y-3 rounded-lg border bg-secondary/60 p-4 text-sm">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email</dt><dd className="mt-0.5 break-all font-medium">{created.email}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Temporary password</dt><dd className="mt-0.5 break-all font-mono font-medium">{created.password}</dd></div>
            </dl>
            <div className="flex justify-end gap-2 border-t pt-5">
              <Button variant="outline" onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy details"}</Button>
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-xl font-bold">Create user</DialogTitle>
              <DialogDescription>Add a teammate or candidate with a temporary password.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} noValidate className="space-y-5">
              {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
              <fieldset disabled={pending} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="user-name">Full name <span className="text-destructive">*</span></Label>
                  <Input id="user-name" autoFocus value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ada Okafor" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="user-email">Email <span className="text-destructive">*</span></Label>
                  <Input id="user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ada@example.com" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="user-role">Role <span className="text-destructive">*</span></Label>
                  <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                    <SelectTrigger id="user-role" className="w-full"><SelectValue placeholder="Choose a role" /></SelectTrigger>
                    <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{roleDisplayLabel(r)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="user-company">Company <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id="user-company" value={company} onChange={(e) => setCompany(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="user-password">Temporary password <span className="text-destructive">*</span></Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input id="user-password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
                      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                    <Button type="button" variant="outline" onClick={() => { setPassword(generatePassword(12)); setShow(true); }}>Generate</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                </div>
              </fieldset>
              <div className="flex justify-end gap-2 border-t pt-5">
                <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />}{pending ? "Creating…" : "Create user"}</Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
