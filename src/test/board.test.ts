import { describe, expect, it } from "vitest";
import {
  BOARD_STAGES,
  addCandidateSchema,
  boardError,
  candidateInsert,
  candidateStageSchema,
  filterCandidates,
  moveCandidateInBoard,
  type BoardCandidate,
  type BoardData,
} from "@/lib/board";

const candidate: BoardCandidate = {
  id: "candidate-1",
  job_id: "job-1",
  full_name: "Ada Okafor",
  email: "ada@example.com",
  linkedin_url: null,
  stage: "applied",
  created_at: "2026-12-05T00:00:00Z",
};

describe("Board rules", () => {
  it("uses exactly the six pipeline stages in board order", () => {
    expect(BOARD_STAGES).toEqual(["applied", "screening", "interview", "offer", "hired", "rejected"]);
    expect(candidateStageSchema.safeParse({ id: "bc9bdf80-03a3-4c50-9bb1-cc5b8f4484b8", stage: "archived" }).success).toBe(false);
  });

  it("filters by selected job and by candidate name or email", () => {
    const other = { ...candidate, id: "candidate-2", job_id: "job-2", full_name: "Tunde Bello", email: "tunde@example.com" };
    expect(filterCandidates([candidate, other], "all", "ada").map((item) => item.id)).toEqual(["candidate-1"]);
    expect(filterCandidates([candidate, other], "all", "TUNDE@EXAMPLE").map((item) => item.id)).toEqual(["candidate-2"]);
    expect(filterCandidates([candidate, other], "job-2", "")).toEqual([other]);
    expect(filterCandidates([candidate, other], "job-2", "Ada")).toEqual([]);
  });

  it("adds candidates to applied with no applicant account", () => {
    const fields = addCandidateSchema.parse({
      job_id: "bc9bdf80-03a3-4c50-9bb1-cc5b8f4484b8",
      full_name: " Ada Okafor ",
      email: "ada@example.com",
      linkedin_url: "",
    });
    const inserted = candidateInsert(fields);
    expect(inserted.full_name).toBe("Ada Okafor");
    expect(inserted.applicant_id).toBeNull();
    expect(inserted.stage).toBe("applied");
    expect(inserted.linkedin_url).toBeNull();
  });

  it("requires a job, a name, a valid email, and an http LinkedIn URL", () => {
    const valid = { job_id: "bc9bdf80-03a3-4c50-9bb1-cc5b8f4484b8", full_name: "Ada", email: "ada@example.com", linkedin_url: "https://linkedin.com/in/ada" };
    expect(addCandidateSchema.safeParse(valid).success).toBe(true);
    expect(addCandidateSchema.safeParse({ ...valid, job_id: "" }).success).toBe(false);
    expect(addCandidateSchema.safeParse({ ...valid, full_name: " " }).success).toBe(false);
    expect(addCandidateSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(addCandidateSchema.safeParse({ ...valid, linkedin_url: "linkedin.com/in/ada" }).success).toBe(false);
  });

  it("shows the requested duplicate-candidate message for unique violations", () => {
    expect(boardError({ code: "23505", message: "duplicate key" }, "save")).toBe("This person has already been added to this job.");
  });

  it("updates only the moved candidate in the optimistic board data", () => {
    const other = { ...candidate, id: "candidate-2", stage: "interview" as const };
    const data: BoardData = { jobs: [{ id: "job-1", title: "Designer", status: "open" }], candidates: [candidate, other] };
    const moved = moveCandidateInBoard(data, "candidate-1", "offer");
    expect(moved.candidates[0]?.stage).toBe("offer");
    expect(moved.candidates[1]).toEqual(other);
    expect(moved.jobs).toBe(data.jobs);
    expect(data.candidates[0]?.stage).toBe("applied");
  });
});
