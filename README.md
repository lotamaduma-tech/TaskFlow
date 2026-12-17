# TaskFlow — Personal Growth Planner

A private, mobile-friendly daily planner for faith, academics, programming, health, home responsibilities and personal progress.

## Current development branch
`feature/personal-growth-dashboard-v1`

## Stack
- HTML, CSS and JavaScript modules
- Supabase Auth
- Supabase Postgres with Row Level Security

## Setup
1. Create a dedicated Supabase project.
2. Apply `supabase/migrations/001_initial_schema.sql`.
3. Set the Supabase project URL and publishable key in `js/config.js`.
4. Enable the desired email/password sign-in settings in Supabase Auth.
5. Deploy the static site to the existing hosting project.

Never place a Supabase service-role/secret key in browser code. All personal tables use user-scoped RLS policies.

## Daily routine
The first successful sign-in creates a default daily routine template. A day's schedule is generated automatically from the active template the first time that date is opened. Completion is stored per date, so past days remain unchanged when the default routine is edited.
