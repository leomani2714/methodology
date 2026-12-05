# Flowboard Pro

A static project planning workspace with multiple delivery methods, task tracking, backups, and shared storage through Supabase.
For large teams, it now includes business units, teams, reporting information, role-aware workspace controls, project ownership and cross-project capacity planning.

## Project map

| File | What it contains |
| --- | --- |
| [index.html](index.html) | Page structure, dialogs, navigation, and script loading order |
| [style.css](style.css) | Workspace, board, dialog, and responsive styles |
| [script.js](script.js) | App state, board rendering, interactions, Supabase sync, and sign-in |
| [supabase-config.js](supabase-config.js) | Supabase project URL and browser publishable key |
| [supabase-setup.sql](supabase-setup.sql) | Database table, access policies, and realtime setup |
| [SETUP.md](SETUP.md) | Steps for connecting and deploying the shared workspace |

## Where to look in `script.js`

The file is grouped into numbered sections. Search for the section heading to jump to a feature.

1. Shared helpers and delivery method definitions
2. Workspace data, validation, and persistence
3. Board rendering
4. Rendering and task creation
5. Workspace actions and user interactions
6. Supabase sync and authentication

## Run the app

Follow [SETUP.md](SETUP.md) to configure Supabase and serve the app over HTTP or HTTPS. `index.html` loads the Supabase client, then `supabase-config.js`, then `script.js`; keep that order when changing script tags.

## Deploy to Vercel

This is a static site with no build step. Push the app files to GitHub, import the repository in Vercel, and deploy with the default settings. See [SETUP.md](SETUP.md) for Supabase auth URL configuration and security notes.
