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

/** Opens a CV in a new tab using a link that expires after one minute. */
export async function openCv(path: string): Promise<void> {
  // Open the tab first, inside the click, so the browser's popup blocker allows it.
  const win = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("cvs").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    win?.close();
    throw new Error("Couldn't open this CV.");
  }
  if (win) win.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}