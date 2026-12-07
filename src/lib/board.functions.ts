import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  addCandidateSchema,
  boardError,
  boardStageSchema,
  candidateInsert,
  candidateStageSchema,
  type BoardCandidate,
  type BoardJob,
} from "@/lib/board";

const PAGE_SIZE = 1000;
const CandidateColumns = "id,job_id,full_name,email,linkedin_url,cv_path,stage,created_at";

function normalizeCandidate(row: Omit<BoardCandidate, "stage"> & { stage: string }): BoardCandidate {
  return { ...row, stage: boardStageSchema.parse(row.stage) };
}

export const getBoardData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    async function readJobs(): Promise<BoardJob[]> {
      const rows: BoardJob[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const result = await context.supabase.from("jobs")
          .select("id,title,status")
          .order("title", { ascending: true }).order("id", { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (result.error) throw new Error(boardError(result.error, "load"));
        rows.push(...(result.data ?? []));
        if (!result.data || result.data.length < PAGE_SIZE) return rows;
      }
    }

    async function readCandidates(): Promise<BoardCandidate[]> {
      const rows: BoardCandidate[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const result = await context.supabase.from("applications")
          .select(CandidateColumns)
          .order("created_at", { ascending: false }).order("id", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (result.error) throw new Error(boardError(result.error, "load"));
        rows.push(...(result.data ?? []).map(normalizeCandidate));
        if (!result.data || result.data.length < PAGE_SIZE) return rows;
      }
    }

    const [jobs, candidates] = await Promise.all([readJobs(), readCandidates()]);
    return { jobs, candidates };
  });

export const addCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(addCandidateSchema)
  .handler(async ({ data, context }) => {
    // Only keep a CV path that sits in the caller's own storage folder.
    const ownCvPath = data.cv_path && data.cv_path.startsWith(`${context.userId}/`) ? data.cv_path : null;
    const result = await context.supabase.from("applications")
      .insert(candidateInsert({ ...data, cv_path: ownCvPath })).select(CandidateColumns).single();
    if (result.error) throw new Error(boardError(result.error, "save"));
    return normalizeCandidate(result.data);
  });

export const setCandidateStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(candidateStageSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("applications")
      .update({ stage: data.stage }).eq("id", data.id).select(CandidateColumns).single();
    if (result.error) throw new Error(boardError(result.error, "move"));
    return normalizeCandidate(result.data);
  });