-- seed.sql: demo data for EWork.
-- Run in the Supabase SQL Editor. It uses the demo accounts when they exist (emails in the first
-- block), otherwise your oldest recruiter and candidate accounts. It needs at least 1 recruiter and 1 candidate.
-- Safe to run again: it removes the chosen recruiters' jobs (and their candidates) and recreates them.
-- It does not create CV files or AI assessments. Add those through the app so they are real.

do $$
declare
  v_amara  uuid;
  v_daniel uuid;
  v_tunde  uuid;
  v_ngozi  uuid;
begin
  select coalesce(
    (select id from profiles where email = 'amara.recruiter@example.com' and role = 'recruiter'),
    (select id from profiles where role = 'recruiter' order by created_at limit 1)) into v_amara;
  select coalesce(
    (select id from profiles where email = 'daniel.recruiter@example.com' and role = 'recruiter'),
    (select id from profiles where role = 'recruiter' and id <> v_amara order by created_at limit 1),
    v_amara) into v_daniel;
  select coalesce(
    (select id from profiles where email = 'tunde.candidate@example.com' and role = 'job_seeker'),
    (select id from profiles where role = 'job_seeker' order by created_at limit 1)) into v_tunde;
  select coalesce(
    (select id from profiles where email = 'ngozi.candidate@example.com' and role = 'job_seeker'),
    (select id from profiles where role = 'job_seeker' and id <> v_tunde order by created_at limit 1),
    v_tunde) into v_ngozi;

  if v_amara is null or v_tunde is null then
    raise exception 'Need at least one recruiter account and one candidate account. Create them on the Users page first.';
  end if;

  update profiles set company = 'Lagos Fintech Ltd' where id = v_amara and company is null;
  if v_daniel <> v_amara then
    update profiles set company = 'Brightpath Health' where id = v_daniel and company is null;
  end if;

  -- Start clean: deleting a job also deletes its applications and private notes.
  delete from jobs where owner_id in (v_amara, v_daniel);

  -- JOBS: live, expired (open but past its deadline), closed, plus two for the second recruiter.
  insert into jobs (owner_id, title, company, location, description, status, closes_at, created_at) values
    (v_amara, 'Senior Backend Engineer', 'Lagos Fintech Ltd', 'Lagos, Nigeria · Hybrid',
     'We build payment APIs used by merchants across West Africa. You will own backend services end to end.' || E'\n\n' ||
     'Requirements:' || E'\n' ||
     '- 5+ years of Python, with Django or FastAPI' || E'\n' ||
     '- Strong PostgreSQL and API design skills' || E'\n' ||
     '- Experience with payments or other high-reliability systems' || E'\n' ||
     '- Comfortable with Docker, CI/CD and AWS',
     'open', now() + interval '21 days', now() - interval '12 days'),
    (v_amara, 'Data Analyst', 'Lagos Fintech Ltd', 'Remote (Africa)',
     'Turn transaction data into decisions for our product and risk teams. SQL is a must and dashboards are a daily task.',
     'open', null::timestamptz, now() - interval '9 days'),
    (v_amara, 'Product Designer', 'Lagos Fintech Ltd', 'Lagos, Nigeria',
     'Design simple, trustworthy money experiences for web and mobile.',
     'open', now() - interval '5 days', now() - interval '30 days'),
    (v_amara, 'QA Engineer', 'Lagos Fintech Ltd', 'Lagos, Nigeria',
     'Own test strategy and automation for our payments platform.',
     'closed', null::timestamptz, now() - interval '45 days'),
    (v_daniel, 'Machine Learning Engineer', 'Brightpath Health', 'Remote',
     'Build models that help clinics predict appointment no-shows and plan staffing. Python, scikit-learn and deployment experience required.',
     'open', now() + interval '30 days', now() - interval '6 days'),
    (v_daniel, 'Customer Success Manager', 'Brightpath Health', 'Abuja, Nigeria',
     'Help clinic owners get value from our scheduling platform and keep them for the long term.',
     'open', now() + interval '14 days', now() - interval '4 days');

  -- CANDIDATES added by recruiters (no candidate account, so applicant_id stays empty).
  insert into applications (job_id, applicant_id, full_name, email, linkedin_url, stage, created_at)
  select j.id, null, v.full_name, v.email, v.linkedin, v.stage, now() - make_interval(days => v.days_ago)
  from (values
    ('Senior Backend Engineer', 'Chinedu Okoro',   'chinedu.okoro@example.com',   'https://www.linkedin.com/in/chinedu-okoro-demo',   'applied',   2),
    ('Senior Backend Engineer', 'Aisha Bello',     'aisha.bello@example.com',     'https://www.linkedin.com/in/aisha-bello-demo',     'applied',   3),
    ('Senior Backend Engineer', 'Emeka Obi',       'emeka.obi@example.com',       null,                                               'screening', 5),
    ('Senior Backend Engineer', 'Folake Adeyinka', 'folake.adeyinka@example.com', 'https://www.linkedin.com/in/folake-adeyinka-demo', 'interview', 8),
    ('Senior Backend Engineer', 'Kelechi Nwankwo', 'kelechi.nwankwo@example.com', 'https://www.linkedin.com/in/kelechi-nwankwo-demo', 'offer',     10),
    ('Senior Backend Engineer', 'Segun Alade',     'segun.alade@example.com',     null,                                               'rejected',  9),
    ('Data Analyst',            'Zainab Musa',     'zainab.musa@example.com',     'https://www.linkedin.com/in/zainab-musa-demo',     'applied',   1),
    ('Data Analyst',            'Ibrahim Sule',    'ibrahim.sule@example.com',    null,                                               'screening', 4),
    ('Data Analyst',            'Blessing Okafor', 'blessing.okafor@example.com', 'https://www.linkedin.com/in/blessing-okafor-demo', 'interview', 7),
    ('Product Designer',        'Yetunde Ajayi',   'yetunde.ajayi@example.com',   'https://www.linkedin.com/in/yetunde-ajayi-demo',   'interview', 20),
    ('Product Designer',        'Tobi Williams',   'tobi.williams@example.com',   null,                                               'applied',   22),
    ('QA Engineer',             'Femi Adebayo',    'femi.adebayo@example.com',    null,                                               'hired',     35),
    ('QA Engineer',             'Uche Nnamdi',     'uche.nnamdi@example.com',     null,                                               'rejected',  38),
    ('Machine Learning Engineer', 'Ada Obiora',    'ada.obiora@example.com',      'https://www.linkedin.com/in/ada-obiora-demo',      'applied',   2),
    ('Machine Learning Engineer', 'Samuel Eze',    'samuel.eze@example.com',      null,                                               'screening', 3),
    ('Customer Success Manager', 'Halima Garba',   'halima.garba@example.com',    null,                                               'applied',   1),
    ('Customer Success Manager', 'Peter Okon',     'peter.okon@example.com',      'https://www.linkedin.com/in/peter-okon-demo',      'interview', 3)
  ) as v(job_title, full_name, email, linkedin, stage, days_ago)
  join jobs j on j.title = v.job_title and j.owner_id in (v_amara, v_daniel);

  -- APPLICATIONS made by candidate accounts themselves, so "My applications" has content.
  -- A candidate applies to several jobs but never twice to the same one (duplicates are skipped).
  insert into applications (job_id, applicant_id, full_name, email, linkedin_url, stage, created_at)
  select j.id, p.id, coalesce(p.full_name, split_part(p.email, '@', 1)), p.email, null, v.stage, now() - make_interval(days => v.days_ago)
  from (values
    ('a', 'Senior Backend Engineer',   'screening', 6),
    ('a', 'Data Analyst',              'applied',   2),
    ('a', 'Machine Learning Engineer', 'applied',   1),
    ('b', 'Senior Backend Engineer',   'applied',   2),
    ('b', 'Customer Success Manager',  'interview', 3)
  ) as v(who, job_title, stage, days_ago)
  join profiles p on p.id = case v.who when 'a' then v_tunde else v_ngozi end
  join jobs j on j.title = v.job_title and j.owner_id in (v_amara, v_daniel)
  on conflict do nothing;

  -- PRIVATE recruiter notes and rejection reasons (candidates can never read these).
  insert into application_private (application_id, notes, rejection_reason)
  select a.id, v.notes, v.reason
  from (values
    ('Senior Backend Engineer', 'folake.adeyinka@example.com', 'Strong system design answers. Second interview with the CTO on Friday.', null),
    ('Senior Backend Engineer', 'kelechi.nwankwo@example.com', 'Excellent references. Offer sent, waiting for a reply.', null),
    ('Senior Backend Engineer', 'segun.alade@example.com',     'Good attitude but limited production Python experience.', 'Not enough backend depth'),
    ('Data Analyst',            'blessing.okafor@example.com', 'Great SQL test. Asked about remote working hours.', null),
    ('QA Engineer',             'uche.nnamdi@example.com',     'Role was filled before the final round.', 'Position filled'),
    ('Customer Success Manager', 'peter.okon@example.com',     'Warm and organised. Wants to start in March.', null)
  ) as v(job_title, email, notes, reason)
  join jobs j on j.title = v.job_title and j.owner_id in (v_amara, v_daniel)
  join applications a on a.job_id = j.id and lower(a.email) = v.email;
end $$;

-- Quick check: lists each recruiter used with their job and candidate counts.
select p.email as recruiter,
       count(distinct j.id) as jobs,
       count(a.id) as candidates
from profiles p
left join jobs j on j.owner_id = p.id
left join applications a on a.job_id = j.id
where p.role = 'recruiter'
group by p.email
order by p.email;