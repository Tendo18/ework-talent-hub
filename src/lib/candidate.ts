import { z } from "zod";
import type { BoardStage } from "@/lib/board";

export const CANDIDATE_STAGE_LABELS: Record<BoardStage, string> = {
  applied: "Application received",
  screening: "In review",
  interview: "Interview stage",
  offer: "Offer",
  hired: "Hired",
  rejected: "Not selected",
};

export type OpenJob = { id: string; title: string; company?: string | null; location: string | null; description: string | null; closes_at: string | null };
export type MyApplication = { id: string; job_id: string; stage: string; created_at: string | null; job: { title: string; company?: string | null; location: string | null } | null };

export const applySchema = z.object({
  job_id: z.uuid(),
  full_name: z.string().trim().min(1, "Enter your full name."),
  linkedin_url: z.string().trim().refine((v) => !v || v.startsWith("http"), "LinkedIn URL must start with http."),
  cv_path: z.string().max(200).nullable().optional(),
});
export type ApplyFields = z.infer<typeof applySchema>;

export function applicationInsert(fields: ApplyFields, userId: string, accountEmail: string) {
  // Only keep a CV path that sits in the applicant's own storage folder.
  const ownCvPath = fields.cv_path && fields.cv_path.startsWith(`${userId}/`) ? fields.cv_path : null;
  return {
    job_id: fields.job_id,
    applicant_id: userId,
    full_name: fields.full_name,
    email: accountEmail,
    linkedin_url: fields.linkedin_url || null,
    stage: "applied" as const,
    ...(ownCvPath ? { cv_path: ownCvPath } : {}),
  };
}

export function applyError(error: { code?: string }): string {
  if (error.code === "23505") return "You've already applied to this job.";
  if (error.code === "42501") return "This job is no longer accepting applications.";
  return "Couldn't send your application. Please try again.";
}

export function searchOpenJobs(jobs: OpenJob[], search: string): OpenJob[] {
  const q = search.trim().toLocaleLowerCase();
  if (!q) return jobs;
  return jobs.filter(
    (j) =>
      j.title.toLocaleLowerCase().includes(q) ||
      (j.company ?? "").toLocaleLowerCase().includes(q) ||
      (j.location ?? "").toLocaleLowerCase().includes(q),
  );
}