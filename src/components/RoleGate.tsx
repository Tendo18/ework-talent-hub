import type { ReactNode } from "react";
import { ShieldX } from "lucide-react";
import { useAuth, type Role } from "@/lib/auth";

export function RoleGate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { profile } = useAuth();
  if (!profile || !allow.includes(profile.role)) {
    return (
      <div className="mx-auto mt-16 max-w-sm rounded-xl border bg-card p-8 text-center shadow-soft">
        <div className="mx-auto flex size-11 items-center justify-center rounded-lg bg-destructive/10">
          <ShieldX className="size-5 text-destructive" />
        </div>
        <h1 className="mt-4 font-display text-lg font-bold">Not allowed</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your role doesn't have access to this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
