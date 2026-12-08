-- schema.sql: full database setup for EWork (tables, permission rules, storage rules).
-- Run once in the Supabase SQL Editor on an empty project. Then create the first admin (see README).
-- Row Level Security is what protects the data: the app talks to the database as the signed-in user,
-- so these rules decide who can read or change each row.

-- TABLES -------------------------------------------------------------------------------------------

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text,
  company text,
  role text not null default 'job_seeker' check (role in ('admin', 'recruiter', 'job_seeker')),
  created_at timestamptz default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  company text,
  description text,
  location text,
  status text not null default 'open' check (status in ('open', 'closed')),
  closes_at timestamptz,
  created_at timestamptz default now()
);

-- One row per person applying to one job. Each row is a card on the board.
create table applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  applicant_id uuid references profiles(id),  -- empty when a recruiter adds someone by hand
  full_name text not null,
  email text not null,
  linkedin_url text,
  cv_path text,
  cv_text text,
  stage text not null default 'applied'
    check (stage in ('applied', 'screening', 'interview', 'offer', 'hired', 'rejected')),
  created_at timestamptz default now(),
  unique (job_id, applicant_id)
);

-- The same email cannot apply to the same job twice. An index is needed because of lower(email).
create unique index one_application_per_email_per_job on applications (job_id, lower(email));

-- Recruiter-only data, kept apart so candidates (who can read their own application) never see it.
create table application_private (
  application_id uuid primary key references applications(id) on delete cascade,
  notes text,
  rejection_reason text,
  ai_assessment jsonb
);

-- HELPER FUNCTIONS ----------------------------------------------------------------------------------
-- security definer lets these read other tables without running into the rules they help enforce.

create function my_role() returns text
language sql security definer stable set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

create function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce(my_role() = 'admin', false);
$$;

-- A job is live if it is open and its deadline (if any) has not passed.
create function job_is_live(j_status text, j_closes_at timestamptz) returns boolean
language sql stable as $$
  select j_status = 'open' and (j_closes_at is null or j_closes_at > now());
$$;

create function owns_job(j_id uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from jobs where id = j_id and owner_id = auth.uid());
$$;

create function has_applied_to(j_id uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from applications where job_id = j_id and applicant_id = auth.uid());
$$;

-- Every new login becomes a candidate, whatever the client sends.
-- Admins and recruiters get their role set by the create-user edge function.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, role)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', 'job_seeker');
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- PERMISSION RULES ---------------------------------------------------------------------------------

alter table profiles enable row level security;
alter table jobs enable row level security;
alter table applications enable row level security;
alter table application_private enable row level security;

grant select, insert, update, delete on profiles, jobs, applications, application_private to authenticated;

-- profiles
create policy "admin full access" on profiles for all using (is_admin()) with check (is_admin());
create policy "read own profile" on profiles for select using (id = auth.uid());
create policy "update own profile" on profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = my_role());  -- cannot change own role

-- jobs
create policy "admin full access" on jobs for all using (is_admin()) with check (is_admin());
create policy "recruiter manages own jobs" on jobs for all
  using (my_role() = 'recruiter' and owner_id = auth.uid())
  with check (my_role() = 'recruiter' and owner_id = auth.uid());
create policy "candidates see live jobs" on jobs for select
  using (my_role() = 'job_seeker' and job_is_live(status, closes_at));
create policy "candidates read jobs they applied to" on jobs for select
  using (my_role() = 'job_seeker' and has_applied_to(id));

-- applications
create policy "admin full access" on applications for all using (is_admin()) with check (is_admin());
create policy "recruiter manages applications on own jobs" on applications for all
  using (my_role() = 'recruiter' and owns_job(job_id))
  with check (my_role() = 'recruiter' and owns_job(job_id));
create policy "candidate reads own applications" on applications for select using (applicant_id = auth.uid());
-- A candidate can only apply as themselves, with their own email, at the first stage,
-- to a live job, and may only attach a CV from their own storage folder.
create policy "candidate applies for themselves" on applications for insert with check (
  my_role() = 'job_seeker'
  and applicant_id = auth.uid()
  and lower(email) = lower((select email from profiles where id = auth.uid()))
  and stage = 'applied'
  and (cv_path is null or cv_path like auth.uid()::text || '/%')
  and exists (select 1 from jobs j where j.id = job_id and job_is_live(j.status, j.closes_at))
);

-- application_private: no candidate policy, so candidates get no access at all.
create policy "admin full access" on application_private for all using (is_admin()) with check (is_admin());
create policy "recruiter manages private data on own jobs" on application_private for all
  using (my_role() = 'recruiter' and exists (
    select 1 from applications a where a.id = application_id and owns_job(a.job_id)))
  with check (my_role() = 'recruiter' and exists (
    select 1 from applications a where a.id = application_id and owns_job(a.job_id)));

-- CV STORAGE ----------------------------------------------------------------------------------------
-- Private bucket, PDF only, 5 MB. Files live at <uploader user id>/<random id>.pdf.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

-- Readable by admins, the uploader, and the recruiter who owns the job an application points at.
create function can_read_cv(object_name text) returns boolean
language sql security definer stable set search_path = public as $$
  select is_admin()
    or (storage.foldername(object_name))[1] = auth.uid()::text
    or exists (select 1 from applications a where a.cv_path = object_name and owns_job(a.job_id));
$$;

create policy "cv read" on storage.objects for select to authenticated
  using (bucket_id = 'cvs' and can_read_cv(name));
create policy "cv upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cv delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);