import { createFileRoute } from "@tanstack/react-router";
import { RoleGate } from "@/components/RoleGate";

export const Route = createFileRoute("/_authenticated/my-applications")({
  head: () => ({ meta: [{ title: "My applications — EWork" }, { name: "description", content: "Track your job applications in EWork." }, { property: "og:title", content: "My applications — EWork" }, { property: "og:description", content: "Track your job applications in EWork." }] }),
  component: () => (
    <RoleGate allow={["job_seeker"]}>
      <h1 className="text-xl font-semibold tracking-tight">My applications</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your applications will appear here.</p>
      <div className="mt-6 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Coming soon</div>
    </RoleGate>
  ),
});
