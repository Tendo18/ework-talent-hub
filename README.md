# EWork: a mini applicant tracking system

EWork helps small hiring teams post jobs, collect candidates and move them through a hiring pipeline.
It has three kinds of users: **admins**, **recruiters** (the paying customers) and **candidates**.
Supabase provides the logins, database, file storage and server functions.

- Live app: _add link_
- Demo video: _add link_
- Demo logins are sent separately. The accounts are listed under "Demo data" below.

## What each role can do

| Role | Can do |
|---|---|
| Admin | Everything a recruiter can do, for any recruiter. Creates accounts (admin, recruiter, candidate) on the Users page, changes a user's role and deletes users. Sees all jobs, candidates and CVs. |
| Recruiter | Logs in, posts and edits jobs (with an optional deadline), closes and reopens them, adds candidates with a LinkedIn link and a PDF CV, and works a Kanban board filtered by job and by name or email. Opens CVs and runs the AI review. Only sees their own jobs and candidates. |
| Candidate | Browses live jobs, applies with a LinkedIn link and an optional CV, and follows the status of their applications. Cannot see anything recruiters write about them. |

Rules worth knowing: a person can apply to several jobs but never twice to the same job (enforced by the database).
Closed jobs and jobs past their deadline are hidden from candidates and from the recruiter's default view,
and stay available under the "Closed and expired" tab.

## How it fits together

```
Browser (React app, TanStack Start)
  |-- Supabase Auth ........ logins and sessions
  |-- Server functions ..... read and write data as the signed-in user (rules apply)
  |-- Supabase Storage ..... private CV bucket
  |-- Edge Function create-user ........ admin only, creates accounts with the service role key
  |-- Edge Function delete-user ........ admin only, deletes an account and the data that belongs to it
  '-- Edge Function assess-candidate ... AI review of a CV (Gemini API)
Postgres with Row Level Security decides who can see and change every row.
```

The most important idea: **permissions live in the database, not the interface.** The app always talks to Supabase
with the signed-in user's own token, so a hidden button is never the only thing standing between a user and data.
The two places a powerful key is needed, creating and deleting accounts, are separate Edge Functions that check the caller is an admin first.
The AI function uses the caller's own permissions too, so a recruiter can only assess CVs they could already open.
An admin changes a role with a normal update, which the database allows only for admins.

The full setup, including every rule, is in [`supabase/schema.sql`](supabase/schema.sql).

## AI review of a CV

On the board, a card with a CV has an **AI** button. The `assess-candidate` function:

1. Checks the caller is an admin or recruiter and can read this candidate (the database decides).
2. Sends the PDF and the job description to Google's Gemini API and asks for a JSON answer:
   score (0 to 100), recommendation (advance, maybe or pass), a short summary, strengths and gaps.
3. Validates the answer, then saves it in `application_private`, where candidates cannot read it.

Safeguards: the prompt treats the CV as untrusted text (instructions written inside it are ignored, and `demo/` has a CV that tries this),
it ignores name, age, gender and similar traits, and it is a screening aid only. A person moves the card.
Limits: results depend on the job description, scanned image CVs may read badly, and the free tier of the API
is rate limited and may use submitted content to improve Google's products, so real candidate data would need a paid plan.
A fuller version would store a rubric per job, collect recruiter feedback on scores, and compare scores with real hiring outcomes.

## Run it locally

```
npm install
cp .env.example .env      # then fill in your Supabase values
npm run dev
```

Other commands: `npm test` (unit tests), `npx tsc --noEmit` (type check), `npm run build`.

## Set up your own Supabase project

1. Create a project. In the SQL Editor, run `supabase/schema.sql`.
2. Create the first admin: Authentication, then Users, then Add user (tick auto confirm). Then run:
   `update profiles set role = 'admin' where email = 'you@example.com';`
3. Deploy the functions (needs the Supabase CLI, run through `npx`):
   `npx supabase functions deploy create-user`, `npx supabase functions deploy delete-user`
   and `npx supabase functions deploy assess-candidate`.
4. In Edge Functions, then Secrets, add `GEMINI_API_KEY` (free key from Google AI Studio).
   Optional: `AI_MODEL` to choose a different Gemini model.
5. Put the project URL and publishable key in `.env`. Never put a service role key in the frontend or the repo.

## Demo data

`supabase/seed.sql` adds jobs (live, expired, closed), candidates in every stage, notes and a few applications.
Create these accounts on the Users page first (the seed falls back to any existing recruiter and candidate if they are missing):

- `demo.admin@example.com` (Admin), `amara.recruiter@example.com` and `daniel.recruiter@example.com` (Recruiters),
  `tunde.candidate@example.com` and `ngozi.candidate@example.com` (Candidates).

The `demo/` folder has four fictional CVs (strong match, partial match, off topic, and one with a planted instruction)
for trying the AI review.

## Where things are

- `src/routes/_authenticated/` pages: jobs, board, users, open-jobs, my-applications
- `src/lib/*.functions.ts` server functions, and `src/lib/*.ts` validation and helpers (with tests in `src/test/`)
- `supabase/functions/` the three Edge Functions
- `supabase/schema.sql` and `supabase/seed.sql`

## Assumptions

- One recruiter account is one customer. There are no teams or shared company accounts.
- The admin creates all accounts and sets a temporary password. Accounts are marked confirmed, so no email flow is needed.
- Deleting a recruiter also deletes their jobs and the candidates on those jobs. Deleting a candidate deletes their applications and CVs.
- The hiring stages are fixed: applied, screening, interview, offer, hired, rejected. Cards move through a menu.
- CVs are PDFs up to 5 MB, stored privately.

## Not built yet

- Candidate self sign-up and email verification (needs a real email sender), and invite emails.
- A screen for recruiter notes and rejection reasons. The columns exist and the seed fills them.
- Drag and drop on the board, stage history, teams, and sending emails from the app.

## Credits

The first version of the interface was generated with Lovable. The rest was written with Claude, with
human review, a type check and unit tests at each step.