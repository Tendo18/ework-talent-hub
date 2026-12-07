import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applicationInsert, applyError, applySchema, type MyApplication, type OpenJob } from "@/lib/candidate";

export const listOpenJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // No filtering here: RLS decides which jobs a candidate can see.
    const [jobs, applied] = await Promise.all([
      context.supabase.from("jobs").select("id,title,company,location,description,closes_at")
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1000),
      context.supabase.from("applications").select("job_id").eq("applicant_id", context.userId).limit(1000),
    ]);
    if (jobs.error || applied.error) throw new Error("Couldn't load open jobs. Please try again.");
    return { jobs: (jobs.data ?? []) as OpenJob[], appliedJobIds: (applied.data ?? []).map((a) => a.job_id) };
  });

export const applyToJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(applySchema)
  .handler(async ({ data, context }) => {
    const profile = await context.supabase.from("profiles").select("email").eq("id", context.userId).single();
    if (profile.error) throw new Error("Couldn't read your account email. Please try again.");
    const result = await context.supabase.from("applications")
      .insert(applicationInsert(data, context.userId, profile.data.email));
    if (result.error) throw new Error(applyError(result.error));
    return { job_id: data.job_id };
  });

export const listMyApplications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const result = await context.supabase.from("applications")
      .select("id,job_id,stage,created_at,job:jobs!applications_job_id_fkey(title,company,location)")
      .eq("applicant_id", context.userId)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1000);
    if (result.error) throw new Error("Couldn't load your applications. Please try again.");
    return (result.data ?? []) as MyApplication[];
  });