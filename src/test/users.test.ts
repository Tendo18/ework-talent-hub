import { describe, expect, it } from "vitest";
import { countByTab, createUserSchema, DELETE_USER_FALLBACK, deleteWarning, otherRoles, filterUsers, generatePassword, invokeErrorMessage, type UserRow } from "@/lib/users";

const users: UserRow[] = [
  { id: "1", full_name: "Ada Okafor", email: "ada@x.com", role: "admin", company: null, created_at: null },
  { id: "2", full_name: null, email: "rec@x.com", role: "recruiter", company: null, created_at: null },
  { id: "3", full_name: "Bo", email: "bo@x.com", role: "job_seeker", company: null, created_at: null },
];

describe("Users page rules", () => {
  it("counts each tab", () => expect(countByTab(users)).toEqual({ all: 3, admin: 1, recruiter: 1, job_seeker: 1 }));
  it("Candidates tab shows job_seeker rows", () => expect(filterUsers(users, "job_seeker", "").map((u) => u.id)).toEqual(["3"]));
  it("searches name or email", () => expect(filterUsers(users, "all", "rec@").map((u) => u.id)).toEqual(["2"]));
  it("rejects passwords under 8 characters", () => {
    expect(createUserSchema.safeParse({ full_name: "A", email: "a@b.co", role: "admin", company: "", password: "1234567" }).success).toBe(false);
  });
  it("sends the stored role and null company", () => {
    const r = createUserSchema.parse({ full_name: "A", email: "a@b.co", role: "job_seeker", company: " ", password: "12345678" });
    expect(r.role).toBe("job_seeker");
    expect(r.company).toBeNull();
  });
  it("generates 12-character passwords", () => expect(generatePassword()).toHaveLength(12));
  it("reads the function's error message", async () => {
    const err = { context: new Response(JSON.stringify({ error: "Email already registered" }), { status: 400 }) };
    expect(await invokeErrorMessage(err)).toBe("Email already registered");
    expect(await invokeErrorMessage(new Error("x"))).toBe("Couldn't create this user. Please try again.");
  });
  it("offers only the two roles the user does not have", () => {
    expect(otherRoles("admin")).toEqual(["recruiter", "job_seeker"]);
    expect(otherRoles("recruiter")).toEqual(["admin", "job_seeker"]);
    expect(otherRoles("job_seeker")).toEqual(["admin", "recruiter"]);
  });
  it("warns about what is deleted with each role", () => {
    expect(deleteWarning("recruiter")).toBe("Their jobs and every candidate on those jobs will be deleted too. This can't be undone.");
    expect(deleteWarning("job_seeker")).toBe("Their applications and uploaded CVs will be deleted too. This can't be undone.");
    expect(deleteWarning("admin")).toBe("This admin account will be removed. This can't be undone.");
  });
  it("reads the delete function's error with its own fallback", async () => {
    const err = { context: new Response(JSON.stringify({ error: "Cannot delete the last admin" }), { status: 400 }) };
    expect(await invokeErrorMessage(err, DELETE_USER_FALLBACK)).toBe("Cannot delete the last admin");
    expect(await invokeErrorMessage(new Error("x"), DELETE_USER_FALLBACK)).toBe("Couldn't delete this user. Please try again.");
  });
});
