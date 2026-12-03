import { createFileRoute } from "@tanstack/react-router";
import { Columns3 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_authenticated/board")({
  head: () => ({
    meta: [
      { title: "Board — EWork" },
      { name: "description", content: "View your EWork hiring pipeline." },
      { property: "og:title", content: "Board — EWork" },
      { property: "og:description", content: "View your EWork hiring pipeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RoleGate allow={["admin", "recruiter"]}>
      <EmptyState
        icon={Columns3}
        title="A clearer pipeline is on its way"
        description="Your candidates will move through each hiring stage here."
      />
    </RoleGate>
  ),
});
