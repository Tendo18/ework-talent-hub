import { Badge } from "@/components/ui/badge";
import { roleDisplayLabel, type Role } from "@/lib/auth";
import { cn } from "@/lib/utils";

const roleStyles: Record<Role, string> = {
  admin: "bg-role-admin-bg text-role-admin-fg",
  recruiter: "bg-role-recruiter-bg text-role-recruiter-fg",
  job_seeker: "bg-role-job-seeker-bg text-role-job-seeker-fg",
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full border-transparent px-2.5 py-0.5 text-[11px] leading-5 font-semibold",
        roleStyles[role],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {roleDisplayLabel(role)}
    </Badge>
  );
}
