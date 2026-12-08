// delete-user: lets an admin delete an account.
// Flow: confirm the caller is an admin, remove the user's own applications and CV files, then delete
// the login. Deleting the login also deletes their profile, and a recruiter's jobs and the candidates
// on those jobs go with it. Uses the service role key, so the admin check below is the gate.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 1. Who is calling? Validate the login token, then read their role from the database.
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  if (!token) return json({ error: "Missing login token" }, 401);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) return json({ error: "Invalid login token" }, 401);

  const { data: caller } = await admin.from("profiles").select("role").eq("id", userData.user.id).single();
  if (caller?.role !== "admin") return json({ error: "Only admins can delete accounts" }, 403);

  // 2. Validate the request.
  let userId = "";
  try {
    userId = String((await req.json()).user_id ?? "");
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  if (!UUID.test(userId)) return json({ error: "Invalid user id" }, 400);
  if (userId === userData.user.id) return json({ error: "You can't delete your own account" }, 400);

  const { data: target } = await admin.from("profiles").select("id, email").eq("id", userId).maybeSingle();
  if (!target) return json({ error: "User not found" }, 404);

  // 3. Applications made by this person have no cascade, so remove them first (private notes go with them).
  const { error: appsErr } = await admin.from("applications").delete().eq("applicant_id", userId);
  if (appsErr) {
    console.error("Could not delete applications", appsErr.message);
    return json({ error: "Couldn't remove this user's applications" }, 500);
  }

  // 4. Remove the CV files they uploaded. Best effort: a leftover file is harmless.
  const { data: files } = await admin.storage.from("cvs").list(userId, { limit: 1000 });
  if (files?.length) {
    await admin.storage.from("cvs").remove(files.map((file) => `${userId}/${file.name}`));
  }

  // 5. Delete the login. The profile and a recruiter's jobs cascade from here.
  const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    console.error("Could not delete user", deleteErr.message);
    return json({ error: "Couldn't delete this user" }, 500);
  }

  return json({ deleted: target.email });
});