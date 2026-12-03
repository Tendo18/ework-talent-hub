import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile, homeForRole } from "@/lib/auth";
import { Loading } from "@/components/FullScreenState";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [{ title: "EWork — Applicant tracking" }, { name: "description", content: "EWork is a compact applicant tracking system for recruiters and candidates." }, { property: "og:title", content: "EWork — Applicant tracking" }, { property: "og:description", content: "EWork is a compact applicant tracking system for recruiters and candidates." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    try {
      const p = await fetchProfile(data.user.id);
      throw redirect({ to: homeForRole(p.role) });
    } catch (e) {
      if (e && typeof e === "object" && "isRedirect" in e) throw e;
      throw redirect({ to: "/jobs" });
    }
  },
  component: () => <Loading />,
});
