import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { JOBS_PAGE_SIZE, jobError, jobFilterExpression, jobInsert, jobStatusSchema, listJobsSchema, saveJobSchema } from "@/lib/jobs";

export const listJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(listJobsSchema)
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("jobs")
      .select("id,owner_id,title,description,location,company,status,closes_at,created_at,owner:profiles!jobs_owner_id_fkey(full_name,email)", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false });
    const filter = jobFilterExpression(data.filter, new Date().toISOString());
    if (filter) query = query.or(filter);
    const start = (data.page - 1) * JOBS_PAGE_SIZE;
    const result = await query.range(start, start + JOBS_PAGE_SIZE - 1);
    if (result.error) throw new Error(jobError(result.error, "load"));
    return { jobs: result.data ?? [], total: result.count ?? 0 };
  });

export const saveJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(saveJobSchema)
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    // Updates deliberately leave owner and status unchanged. RLS authorizes every write.
    const query = id
      ? context.supabase.from("jobs").update(fields).eq("id", id)
      : context.supabase.from("jobs").insert(jobInsert(fields, context.userId));
    const result = await query.select("id").single();
    if (result.error) throw new Error(jobError(result.error, "save"));
    return result.data;
  });

export const setJobStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(jobStatusSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("jobs").update({ status: data.status }).eq("id", data.id).select("id").single();
    if (result.error) throw new Error(jobError(result.error, "save"));
    return result.data;
  });
