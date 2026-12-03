import type { ReactNode } from "react";
import { ShieldX } from "lucide-react";
import { useAuth, type Role } from "@/lib/auth";

export function RoleGate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { profile } = useAuth();
  if (!profile || !allow.includes(profile.role)) {
    return (
      <div className="mx-auto mt-16 max-w-sm rounded-lg border bg-card p-6 text-center">
        <ShieldX className="mx-auto size-8 text-destructive" />
        <h1 className="mt-3 text-lg font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your role doesn't have access to this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
