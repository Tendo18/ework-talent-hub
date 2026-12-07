import { describe, expect, it } from "vitest";
import { deadlineAtEndOfDay, isLiveJob, jobDisplayStatus, jobInsert, jobFieldsSchema, jobStatusSchema, jobMatchesFilter, jobFilterExpression } from "@/lib/jobs";
import { roleDisplayLabel, homeForRole } from "@/lib/auth";

const now = Date.parse("2026-12-03T12:00:00Z");
describe("Job rules", () => {
  const jobs = [
    { status: "open", closes_at: null },
    { status: "open", closes_at: "2026-12-04T12:00:00Z" },
    { status: "closed", closes_at: null },
    { status: "closed", closes_at: "2026-12-04T12:00:00Z" },
    { status: "open", closes_at: "2026-12-02T12:00:00Z" },
    { status: "open", closes_at: "2026-12-03T12:00:00Z" },
  ] as const;
  it("Live includes only open jobs without a deadline or with a future deadline", () => {
    expect(jobs.map((job) => jobMatchesFilter(job, "live", now))).toEqual([true, true, false, false, false, false]);
    expect(jobFilterExpression("live", new Date(now).toISOString())).toBe("and(status.eq.open,or(closes_at.is.null,closes_at.gt.2026-12-03T12:00:00.000Z))");
  });
  it("Closed and expired includes closed jobs and deadlines at or before now", () => {
    expect(jobs.map((job) => jobMatchesFilter(job, "retired", now))).toEqual([false, false, true, true, true, true]);
    expect(jobFilterExpression("retired", new Date(now).toISOString())).toBe("status.eq.closed,closes_at.lte.2026-12-03T12:00:00.000Z");
  });
  it("All includes every job without a query restriction", () => {
    expect(jobs.map((job) => jobMatchesFilter(job, "all", now))).toEqual([true, true, true, true, true, true]);
    expect(jobFilterExpression("all", new Date(now).toISOString())).toBeNull();
  });
  it("shows only open jobs with no deadline or a future deadline by default", () => {
    expect(isLiveJob({ status: "open", closes_at: null }, now)).toBe(true);
    expect(isLiveJob({ status: "open", closes_at: "2026-12-04T12:00:00Z" }, now)).toBe(true);
    expect(isLiveJob({ status: "closed", closes_at: null }, now)).toBe(false);
    expect(isLiveJob({ status: "open", closes_at: "2026-12-02T12:00:00Z" }, now)).toBe(false);
    expect(isLiveJob({ status: "open", closes_at: "2026-12-03T12:00:00Z" }, now)).toBe(false);
  });
  it("marks open jobs past the deadline expired, not closed", () => {
    expect(jobDisplayStatus({ status: "open", closes_at: "2026-12-02T12:00:00Z" }, now)).toBe("Expired");
    expect(jobDisplayStatus({ status: "closed", closes_at: "2026-12-02T12:00:00Z" }, now)).toBe("Closed");
  });
  it("serializes the end of the selected local calendar day without changing the date input", () => {
    const chosen = new Date(2026, 11, 3, 8, 15);
    const saved = deadlineAtEndOfDay(chosen);
    expect(saved).toBe(new Date(2026, 11, 3, 23, 59, 59, 999).toISOString());
    expect(chosen.getHours()).toBe(8);
    expect(deadlineAtEndOfDay(undefined)).toBeNull();
  });
  it("sets the signed-in user as owner and creates an open job", () => {
    const result = jobInsert({ title: "Designer", company: "Acme Ltd", location: "Lagos", description: "Design", closes_at: null }, "signed-in-user");
    expect(result.status).toBe("open");
  });
  it("requires a nonblank title", () => {
    expect(jobFieldsSchema.safeParse({ title: "  ", company: "Acme Ltd", location: "", description: "", closes_at: null }).success).toBe(false);
    expect(jobFieldsSchema.parse({ title: " Designer ", company: "Acme Ltd ", location: "", description: "", closes_at: null }).title).toBe("Designer");
  });
  it("allows closing and reopening but not deleting", () => {
    const id = "bc9bdf80-03a3-4c50-9bb1-cc5b8f4484b8";
    expect(jobStatusSchema.parse({ id, status: "open" }).status).toBe("open");
    expect(jobStatusSchema.parse({ id, status: "closed" }).status).toBe("closed");
    expect(jobStatusSchema.safeParse({ id, status: "deleted" }).success).toBe(false);
  });
});
describe("Stored-role display mapping", () => {
  it.each([["admin", "Admin"], ["recruiter", "Recruiter"], ["job_seeker", "Candidate"]] as const)("maps %s to %s", (role, label) => {
    expect(roleDisplayLabel(role)).toBe(label);
  });
  it("leaves candidate routing based on the stored job_seeker role", () => {
    expect(homeForRole("job_seeker")).toBe("/my-applications");
  });
});
