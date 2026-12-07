// assessment.ts: the shape of an AI CV assessment, plus small helpers for showing it.
// The data comes from application_private.ai_assessment, which the assess-candidate function writes.

import { z } from "zod";

export const assessmentSchema = z.object({
  score: z.number().int().min(0).max(100),
  recommendation: z.enum(["advance", "maybe", "pass"]),
  summary: z.string(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  model: z.string().optional(),
  assessed_at: z.string().optional(),
});
export type Assessment = z.infer<typeof assessmentSchema>;

export const RECOMMENDATION_LABELS: Record<Assessment["recommendation"], string> = {
  advance: "Advance",
  maybe: "Maybe",
  pass: "Pass",
};

/** Stored JSON is untrusted until it parses. Returns null when it doesn't match. */
export function parseAssessment(value: unknown): Assessment | null {
  const result = assessmentSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function scoreClasses(score: number): string {
  if (score >= 70) return "bg-stage-hired-bg text-stage-hired-fg";
  if (score >= 45) return "bg-stage-interview-bg text-stage-interview-fg";
  return "bg-stage-rejected-bg text-stage-rejected-fg";
}

/** Reads { error } from a failed supabase.functions.invoke call. */
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = (await context.clone().json()) as { error?: unknown };
      if (typeof body.error === "string" && body.error.trim()) return body.error;
    } catch { /* not JSON */ }
  }
  return fallback;
}