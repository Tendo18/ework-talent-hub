import { createFileRoute } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_authenticated/my-applications")({
  head: () => ({
    meta: [
      { title: "My applications — EWork" },
      { name: "description", content: "Track your job applications in EWork." },
      { property: "og:title", content: "My applications — EWork" },
      { property: "og:description", content: "Track your job applications in EWork." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RoleGate allow={["job_seeker"]}>
      <EmptyState
        icon={FileText}
        title="Your job search, all in one place"
        description="Your applications and their latest progress will appear here."
      />
    </RoleGate>
  ),
});
