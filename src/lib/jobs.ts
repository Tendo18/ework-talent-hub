import { z } from "zod";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export type Job = Tables<"jobs"> & { owner: { full_name: string | null; email: string } | null };
export const JOBS_PAGE_SIZE = 25;
export const jobFieldsSchema = z.object({
  title: z.string().trim().min(1, "Enter a job title."),
  company: z.string().trim().min(1, "Enter your company's name."),
  location: z.string().trim(),
  description: z.string().trim(),
  closes_at: z.iso.datetime().nullable(),
});
export type JobFields = z.infer<typeof jobFieldsSchema>;
export const saveJobSchema = jobFieldsSchema.extend({ id: z.uuid().optional() });
export const jobStatusSchema = z.object({ id: z.uuid(), status: z.enum(["open", "closed"]) });
export const jobFilterSchema = z.enum(["live", "retired", "all"]);
export type JobFilter = z.infer<typeof jobFilterSchema>;
export const listJobsSchema = z.object({ filter: jobFilterSchema, page: z.number().int().min(1).max(100000) });

export function jobFilterExpression(filter: JobFilter, now: string): string | null {
  if (filter === "live") return `and(status.eq.open,or(closes_at.is.null,closes_at.gt.${now}))`;
  if (filter === "retired") return `status.eq.closed,closes_at.lte.${now}`;
  return null;
}

export function jobMatchesFilter(job: Pick<Job, "status" | "closes_at">, filter: JobFilter, now = Date.now()): boolean {
  return filter === "all" || (filter === "live" ? isLiveJob(job, now) : !isLiveJob(job, now));
}

export function deadlineAtEndOfDay(date: Date | undefined): string | null {
  if (!date) return null;
  const deadline = new Date(date);
  deadline.setHours(23, 59, 59, 999);
  return deadline.toISOString();
}

export function jobDisplayStatus(job: Pick<Job, "status" | "closes_at">, now = Date.now()): "Open" | "Closed" | "Expired" {
  if (job.status === "closed") return "Closed";
  return job.closes_at && new Date(job.closes_at).getTime() <= now ? "Expired" : "Open";
}

export function isLiveJob(job: Pick<Job, "status" | "closes_at">, now = Date.now()): boolean {
  return job.status === "open" && (!job.closes_at || new Date(job.closes_at).getTime() > now);
}

export function jobInsert(fields: JobFields, userId: string): TablesInsert<"jobs"> {
  return { ...fields, owner_id: userId, status: "open" };
}

export function jobError(error: { code?: string; message?: string }, action: "load" | "save"): string {
  if (error.code === "42501") return "You don't have permission to save this job. Your changes have not been saved.";
  if (error.code === "PGRST116") return "This job is no longer available or you don't have permission to change it.";
  return action === "load" ? "Couldn't load jobs. Please try again." : "Couldn't save this job. Please check your connection and try again.";
}
