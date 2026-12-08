import { z } from "zod";
import type { Role } from "@/lib/auth";

export type UserRow = { id: string; full_name: string | null; email: string; role: Role; company: string | null; created_at: string | null };
export type UserTab = "all" | Role;

export const ROLES: Role[] = ["admin", "recruiter", "job_seeker"];

export const createUserSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required."),
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["admin", "recruiter", "job_seeker"], { message: "Choose a role." }),
  company: z.string().trim().transform((v) => (v ? v : null)),
  password: z.string().min(8, "The temporary password must be at least 8 characters."),
});
export type CreateUserInput = z.output<typeof createUserSchema>;

/** The two roles a user can be switched to. */
export function otherRoles(role: Role): Role[] {
  return ROLES.filter((r) => r !== role);
}

const DELETE_WARNING: Record<Role, string> = {
  recruiter: "Their jobs and every candidate on those jobs will be deleted too. This can't be undone.",
  job_seeker: "Their applications and uploaded CVs will be deleted too. This can't be undone.",
  admin: "This admin account will be removed. This can't be undone.",
};
export function deleteWarning(role: Role): string {
  return DELETE_WARNING[role];
}

export const DELETE_USER_FALLBACK = "Couldn't delete this user. Please try again.";

export function filterUsers(users: UserRow[], tab: UserTab, search: string) {
  const q = search.trim().toLowerCase();
  return users.filter((u) => (tab === "all" || u.role === tab) &&
    (!q || (u.full_name ?? "").toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
}

export function countByTab(users: UserRow[]): Record<UserTab, number> {
  const c: Record<UserTab, number> = { all: users.length, admin: 0, recruiter: 0, job_seeker: 0 };
  for (const u of users) c[u.role] += 1;
  return c;
}

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
export function generatePassword(length = 12): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join("");
}

/** Reads { error } from a failed supabase.functions.invoke call. */
export async function invokeErrorMessage(error: unknown, fallback = "Couldn't create this user. Please try again."): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx instanceof Response) {
    try {
      const body = (await ctx.clone().json()) as { error?: unknown };
      if (typeof body.error === "string" && body.error.trim()) return body.error;
    } catch { /* not JSON */ }
  }
  return fallback;
}
