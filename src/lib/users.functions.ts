import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { UserRow } from "@/lib/users";
import type { Role } from "@/lib/auth";

const PAGE_SIZE = 1000;

export const listUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rows: UserRow[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const result = await context.supabase.from("profiles")
        .select("id,full_name,email,role,company,created_at")
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (result.error) {
        throw new Error(result.error.code === "42501" ? "You don't have permission to view users." : "Couldn't load users. Please try again.");
      }
      rows.push(...(result.data ?? []).map((r) => ({ ...r, role: r.role as Role })));
      if (!result.data || result.data.length < PAGE_SIZE) return rows;
    }
  });
