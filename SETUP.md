# Flowboard shared workspace

Flowboard saves all projects, tasks, methodology boards, and progress to one shared Supabase workspace. Users must sign in with an email and password before they can view or edit the data.

## Setup

1. In `supabase-config.js`, set the Supabase **Project URL** and **publishable/anon key**. The project URL is the Supabase API URL, not the local app URL.
2. In Supabase **Authentication → Sign In / Providers → Email**, enable email/password. In **Authentication → Settings**, turn off **Allow new users to sign up**. Under **Authentication → Users**, create each team member with their email and a unique password, and confirm the account if email confirmation is enabled. Share credentials securely.
3. In Supabase **SQL Editor**, run `supabase-setup.sql`. This replaces the earlier anonymous-access policies and restricts reads/writes to authenticated users. Run this migration before sharing the updated app.
   - The migration creates `workspace_members` for admin, manager, member and viewer roles.
   - Promote an existing user to `admin` by updating their `workspace_members` row in the Supabase SQL Editor or Table Editor. New sign-ins start as `member`.
   - Keep at least one admin and use the Organization page to add business units, teams and people.
4. In **Database → Publications**, enable `workspace_state` in the `supabase_realtime` publication for live updates.
5. Deploy the static site to Vercel:
   - Create a GitHub repository named `flowboard` and upload the app files, including `index.html`, `script.js`, `style.css`, `supabase-config.js`, and `vercel.json`.
   - In Vercel, choose **Add New → Project**, import the repository, and deploy. No build command or output directory is required.
   - In Supabase **Authentication → URL Configuration**, set the deployed Vercel URL as the **Site URL** and add it to the allowed redirect URLs.
   - Vercel will redeploy when you push changes to the connected GitHub repository.
6. Opening `index.html` directly as a `file://` URL is not supported; use the Vercel HTTPS URL or a local web server.

The browser publishable/anon key is public by design. Access is protected by Supabase Auth and row-level security, not by keeping this key secret. The workspace is shared: every authenticated user can read and edit all projects. Disable public sign-ups so only accounts created by an administrator can access it.

The GitHub repository can be public because it contains only browser code and the Supabase publishable key. Never add a Supabase `service_role` or secret key to this repository or to browser JavaScript.

The workspace is stored as one JSON document. Supabase Realtime sends updates to open browsers. If multiple people make changes at nearly the same time, the most recent save can replace concurrent edits.
