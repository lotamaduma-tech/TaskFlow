-- TaskFlow v1: private daily growth planner
-- Apply only to the dedicated TaskFlow Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Africa/Lagos',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schedule_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Personal',
  start_time time not null,
  end_time time,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_schedule_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid references public.schedule_templates(id) on delete set null,
  schedule_date date not null,
  title text not null,
  category text not null default 'Personal',
  start_time time not null,
  end_time time,
  sort_order integer not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, schedule_date, template_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_date date not null default (now() at time zone 'Africa/Lagos')::date,
  title text not null,
  category text not null default 'Personal',
  priority text not null default 'Normal' check (priority in ('Low','Normal','High')),
  due_time time,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  review_date date not null,
  notes text not null default '',
  completed_count integer not null default 0,
  total_count integer not null default 0,
  completion_percent integer not null default 0 check (completion_percent between 0 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, review_date)
);

create index if not exists daily_schedule_items_user_date_idx on public.daily_schedule_items(user_id, schedule_date, start_time);
create index if not exists tasks_user_date_idx on public.tasks(user_id, task_date, created_at);
create index if not exists journal_entries_user_date_idx on public.journal_entries(user_id, entry_date);

alter table public.profiles enable row level security;
alter table public.schedule_templates enable row level security;
alter table public.daily_schedule_items enable row level security;
alter table public.tasks enable row level security;
alter table public.journal_entries enable row level security;
alter table public.daily_reviews enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "schedule_templates_own" on public.schedule_templates for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_schedule_items_own" on public.daily_schedule_items for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_own" on public.tasks for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "journal_entries_own" on public.journal_entries for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_reviews_own" on public.daily_reviews for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.schedule_templates, public.daily_schedule_items, public.tasks, public.journal_entries, public.daily_reviews to authenticated;

-- New accounts receive a private profile row. No public data is exposed.
create or replace function public.handle_new_taskflow_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_taskflow_user_created on auth.users;
create trigger on_taskflow_user_created
after insert on auth.users
for each row execute procedure public.handle_new_taskflow_user();
