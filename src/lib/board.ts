import { z } from "zod";
import type { TablesInsert } from "@/integrations/supabase/types";

export const BOARD_STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;
export const boardStageSchema = z.enum(BOARD_STAGES);
export type BoardStage = z.infer<typeof boardStageSchema>;

export const STAGE_LABELS: Record<BoardStage, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
};

export type BoardJob = { id: string; title: string; status: string };
export type BoardCandidate = {
  id: string;
  job_id: string;
  full_name: string;
  email: string;
  linkedin_url: string | null;
  cv_path?: string | null;
  stage: BoardStage;
  created_at: string | null;
};
export type BoardData = { jobs: BoardJob[]; candidates: BoardCandidate[] };

export const addCandidateSchema = z.object({
  job_id: z.uuid("Choose a job."),
  full_name: z.string().trim().min(1, "Enter the candidate's full name."),
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  linkedin_url: z.string().trim()
    .refine((value) => !value || value.startsWith("http"), "LinkedIn URL must start with http."),
  cv_path: z.string().max(200).nullable().optional(),
});
export type AddCandidateFields = z.infer<typeof addCandidateSchema>;

export const candidateStageSchema = z.object({ id: z.uuid(), stage: boardStageSchema });

export function candidateInsert(fields: AddCandidateFields): TablesInsert<"applications"> {
  const { cv_path, ...rest } = fields;
  return {
    ...rest,
    linkedin_url: rest.linkedin_url || null,
    applicant_id: null,
    stage: "applied",
    ...(cv_path ? { cv_path } : {}),
  };
}

export function filterCandidates(candidates: BoardCandidate[], jobId: string, search: string): BoardCandidate[] {
  const query = search.trim().toLocaleLowerCase();
  return candidates.filter((candidate) =>
    (jobId === "all" || candidate.job_id === jobId) &&
    (!query || candidate.full_name.toLocaleLowerCase().includes(query) || candidate.email.toLocaleLowerCase().includes(query)),
  );
}

export function moveCandidateInBoard(data: BoardData, candidateId: string, stage: BoardStage): BoardData {
  return {
    ...data,
    candidates: data.candidates.map((candidate) => candidate.id === candidateId ? { ...candidate, stage } : candidate),
  };
}

export function boardError(error: { code?: string; message?: string }, action: "load" | "save" | "move"): string {
  if (action === "save" && error.code === "23505") return "This person has already been added to this job.";
  if (error.code === "42501") return action === "move"
    ? "You don't have permission to move this candidate."
    : "You don't have permission to add a candidate to this job.";
  if (error.code === "PGRST116") return "This candidate is no longer available or you don't have permission to change it.";
  if (action === "load") return "Couldn't load the board. Please try again.";
  return action === "move"
    ? "Couldn't move this candidate. Please try again."
    : "Couldn't add this candidate. Please check your connection and try again.";
}