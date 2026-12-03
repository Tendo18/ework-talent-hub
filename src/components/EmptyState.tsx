import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center py-8">
      <div className="w-full max-w-md rounded-xl border bg-card px-6 py-12 text-center shadow-soft sm:px-10">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" strokeWidth={1.8} />
        </div>
        <h2 className="mt-5 font-display text-xl font-bold text-foreground">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
