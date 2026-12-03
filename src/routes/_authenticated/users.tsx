import { createFileRoute } from "@tanstack/react-router";
import { UsersRound } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "Users — EWork" },
      { name: "description", content: "Manage your EWork hiring team." },
      { property: "og:title", content: "Users — EWork" },
      { property: "og:description", content: "Manage your EWork hiring team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RoleGate allow={["admin"]}>
      <EmptyState
        icon={UsersRound}
        title="Meet your hiring team"
        description="Your team's members and roles will appear here."
      />
    </RoleGate>
  ),
});
