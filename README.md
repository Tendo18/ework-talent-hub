# EWork Talent Hub

Build the frontend for a mini ATS (applicant tracking system) called EWork.

Use React, TypeScript, Tailwind, shadcn/ui and supabase-js.

The Supabase database already exists, with Row Level Security. Do NOT create,

change or drop any tables, functions or policies, and do not suggest migrations.

Tables: profiles (id, email, full_name, company, role), jobs, applications,

application_private. profiles.role is one of: admin, recruiter, job_seeker.

For this first step build only:

1. A login page (email and password, using supabase signInWithPassword) and a

   logout button. No signup page yet.

2. After login, read the user's row from profiles and route by role:

   admin and recruiter go to /jobs, job_seeker goes to /my-applications.

   Both can be simple placeholder pages for now.

3. Protected routes: if not signed in, redirect to /login. If the role is not

   allowed on a page, show a "Not allowed" message.

4. An app shell with a top bar showing the app name, the user's name (or email

   if no name), a role badge, and logout.

5. A clean, compact, professional look that works on mobile. Include loading

   and error states.

Read the Supabase URL and anon key from environment variables. Never use a

service role key anywhere in the frontend.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3c4815d1-44cb-4256-952f-64586598548a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
