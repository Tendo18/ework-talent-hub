// cv.ts: helpers for CV files in the private "cvs" storage bucket.
// Files live at <uploader user id>/<random id>.pdf. The database rules decide who can read them.

import { supabase } from "@/integrations/supabase/client";

export const CV_MAX_BYTES = 5 * 1024 * 1024;

/** Returns a message if the file is not an acceptable CV, otherwise null. */
export function cvFileError(file: File): string | null {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Please upload the CV as a PDF.";
  if (file.size > CV_MAX_BYTES) return "The CV must be 5 MB or smaller.";
  return null;
}

/** Uploads into the signed-in user's own folder and returns the storage path. */
export async function uploadCv(userId: string, file: File): Promise<string> {
  // A random name avoids odd characters from the original file name.
  const path = `${userId}/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage
    .from("cvs")
    .upload(path, file, { contentType: "application/pdf", upsert: false });
  if (error) throw new Error("Couldn't upload the CV. Please try again.");
  return path;
}

/** Best effort cleanup, used when the record that should point at the file was not saved. */
export async function removeCv(path: string): Promise<void> {
  await supabase.storage.from("cvs").remove([path]);
}

/** Opens a CV in a new tab. The download runs with the user's own permissions, so the storage rules apply. */
export async function openCv(path: string): Promise<void> {
  // Open the tab first, inside the click, so the browser's popup blocker allows it.
  const win = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("cvs").download(path);
  if (error || !data) {
    win?.close();
    throw new Error("Couldn't open this CV.");
  }
  // A blob link opens in the browser's own PDF viewer. A link served from the storage domain
  // can be blocked there, which is why this does not use a signed URL.
  const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}