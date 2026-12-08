import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DELETE_USER_FALLBACK, deleteWarning, invokeErrorMessage, type UserRow } from "@/lib/users";

export function DeleteUserDialog({ user, onClose, onDeleted }: { user: UserRow; onClose: () => void; onDeleted: () => Promise<unknown> }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = user.full_name || user.email;

  async function confirm() {
    setError(null);
    setPending(true);
    try {
      const { error: fnError } = await supabase.functions.invoke("delete-user", { body: { user_id: user.id } });
      if (fnError) { setError(await invokeErrorMessage(fnError, DELETE_USER_FALLBACK)); return; }
      toast.success(`${name} was deleted`);
      await onDeleted().catch(() => undefined);
      onClose();
    } catch (e) {
      setError(await invokeErrorMessage(e, DELETE_USER_FALLBACK));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent className="bg-card sm:max-w-md" onEscapeKeyDown={(e) => { if (pending) e.preventDefault(); }} onInteractOutside={(e) => { if (pending) e.preventDefault(); }}>
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-xl font-bold break-words">Delete {name}?</DialogTitle>
          <DialogDescription className="break-all">{user.email}</DialogDescription>
        </DialogHeader>
        {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
        <p className="text-sm leading-relaxed">{deleteWarning(user.role)}</p>
        <div className="flex justify-end gap-2 border-t pt-5">
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}Delete user
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
