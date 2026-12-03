import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorBox({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-sm rounded-lg border border-destructive/30 bg-card p-6 text-center">
      <h1 className="text-base font-semibold text-destructive">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}
