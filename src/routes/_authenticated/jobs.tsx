import { createFileRoute } from "@tanstack/react-router";
import { BriefcaseBusiness } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_authenticated/jobs")({
  head: () => ({
    meta: [
      { title: "Jobs — EWork" },
      { name: "description", content: "Manage job postings in EWork." },
      { property: "og:title", content: "Jobs — EWork" },
      { property: "og:description", content: "Manage job postings in EWork." },
    ],
  }),
  component: () => (
    <RoleGate allow={["admin", "recruiter"]}>
      <EmptyState
        icon={BriefcaseBusiness}
        title="Your next great hire starts here"
        description="Job postings will appear here when your team is ready to start hiring."
      />
    </RoleGate>
  ),
});
