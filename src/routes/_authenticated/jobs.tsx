import { createFileRoute } from "@tanstack/react-router";
import { RoleGate } from "@/components/RoleGate";

export const Route = createFileRoute("/_authenticated/jobs")({
  head: () => ({ meta: [{ title: "Jobs — EWork" }, { name: "description", content: "Manage job postings in EWork." }, { property: "og:title", content: "Jobs — EWork" }, { property: "og:description", content: "Manage job postings in EWork." }] }),
  component: () => (
    <RoleGate allow={["admin", "recruiter"]}>
      <h1 className="text-xl font-semibold tracking-tight">Jobs</h1>
      <p className="mt-1 text-sm text-muted-foreground">Job postings will appear here.</p>
      <div className="mt-6 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Coming soon</div>
    </RoleGate>
  ),
});
