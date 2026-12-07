import { describe, expect, it } from "vitest";
import { applicationInsert, applyError, applySchema, CANDIDATE_STAGE_LABELS, searchOpenJobs } from "@/lib/candidate";

const jobId = "11111111-1111-4111-8111-111111111111";

describe("Candidate applications", () => {
  it("inserts exactly job_id, applicant_id, full_name, email, linkedin_url and stage applied", () => {
    const row = applicationInsert({ job_id: jobId, full_name: "Ada", linkedin_url: "" }, "user-1", "ada@x.com");
    expect(row).toEqual({ job_id: jobId, applicant_id: "user-1", full_name: "Ada", email: "ada@x.com", linkedin_url: null, stage: "applied" });
  });
  it("requires a full name", () => {
    expect(applySchema.safeParse({ job_id: jobId, full_name: " ", linkedin_url: "" }).success).toBe(false);
  });
  it("rejects a LinkedIn URL not starting with http", () => {
    expect(applySchema.safeParse({ job_id: jobId, full_name: "Ada", linkedin_url: "linkedin.com/in/ada" }).success).toBe(false);
  });
  it("maps 23505 to already applied", () => {
    expect(applyError({ code: "23505" })).toBe("You've already applied to this job.");
  });
  it("maps 42501 to no longer accepting", () => {
    expect(applyError({ code: "42501" })).toBe("This job is no longer accepting applications.");
  });
  it("uses candidate-facing stage labels", () => {
    expect(CANDIDATE_STAGE_LABELS).toEqual({ applied: "Application received", screening: "In review", interview: "Interview stage", offer: "Offer", hired: "Hired", rejected: "Not selected" });
  });
  it("searches title and location", () => {
    const jobs = [{ id: "a", title: "Designer", location: "Lagos", description: null, closes_at: null }, { id: "b", title: "Engineer", location: "Berlin", description: null, closes_at: null }];
    expect(searchOpenJobs(jobs, "lagos").map((j) => j.id)).toEqual(["a"]);
    expect(searchOpenJobs(jobs, "engi").map((j) => j.id)).toEqual(["b"]);
  });
});
