import { describe, expect, it } from "vitest";
import { navigationForRole } from "@/lib/navigation";

describe("Role-based navigation", () => {
  it("shows admins Jobs, Board, and Users", () => {
    expect(navigationForRole("admin").map((item) => item.to)).toEqual(["/jobs", "/board", "/users"]);
  });

  it("shows recruiters Jobs and Board but not Users", () => {
    expect(navigationForRole("recruiter").map((item) => item.to)).toEqual(["/jobs", "/board"]);
  });

  it("shows job seekers Open jobs and My applications", () => {
    expect(navigationForRole("job_seeker").map((item) => item.to)).toEqual(["/open-jobs", "/my-applications"]);
  });
});
