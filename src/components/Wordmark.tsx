import { BriefcaseBusiness } from "lucide-react";
import { cn } from "@/lib/utils";

export function Wordmark({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)} aria-label="EWork">
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-[0.625rem] shadow-sm",
          inverse ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
        )}
      >
        <BriefcaseBusiness className="size-4" strokeWidth={2.25} />
      </span>
      <span
        className={cn(
          "font-display text-xl font-extrabold tracking-[-0.05em]",
          inverse ? "text-primary-foreground" : "text-foreground",
        )}
      >
        EWork<span className="text-highlight">.</span>
      </span>
    </div>
  );
}
