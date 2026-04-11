-- MxMe Database Schema
-- Run this in Supabase SQL editor to set up the database

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- Profiles table (linked to Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  created_at timestamptz default now() not null
);

-- Studies table
create table if not exists public.studies (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  description text default '' not null,
  status text check (status in ('baseline', 'intervention', 'complete')) default 'baseline' not null,
  baseline_days integer default 14 not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Study fields (configurable per study)
create table if not exists public.study_fields (
  id uuid primary key default uuid_generate_v4(),
  study_id uuid references public.studies on delete cascade not null,
  name text not null,
  field_type text check (field_type in ('float', 'boolean', 'string')) not null,
  category text check (category in ('medication', 'health')) not null,
  unit text,
  options jsonb
);

-- Entries (daily data points)
create table if not exists public.entries (
  id uuid primary key default uuid_generate_v4(),
  study_id uuid references public.studies on delete cascade not null,
  date date not null,
  data jsonb default '{}' not null,
  phase text check (phase in ('baseline', 'intervention')) not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique (study_id, date)
);

-- Verdicts (computed statistical results)
create table if not exists public.verdicts (
  id uuid primary key default uuid_generate_v4(),
  study_id uuid references public.studies on delete cascade not null unique,
  computed_at timestamptz default now() not null,
  result text check (result in ('likely_helping', 'no_signal', 'likely_not_helping')) not null,
  confidence text check (confidence in ('low', 'medium', 'high')) not null,
  e_value float not null,
  details jsonb default '{}' not null
);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.studies enable row level security;
alter table public.study_fields enable row level security;
alter table public.entries enable row level security;
alter table public.verdicts enable row level security;

-- Profiles: users can only see and update their own profile
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Studies: users can only access their own studies
create policy "Users can view own studies"
  on public.studies for select
  using (auth.uid() = user_id);

create policy "Users can create own studies"
  on public.studies for insert
  with check (auth.uid() = user_id);

create policy "Users can update own studies"
  on public.studies for update
  using (auth.uid() = user_id);

create policy "Users can delete own studies"
  on public.studies for delete
  using (auth.uid() = user_id);

-- Study fields: access via study ownership
create policy "Users can view own study fields"
  on public.study_fields for select
  using (
    exists (
      select 1 from public.studies
      where studies.id = study_fields.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can create own study fields"
  on public.study_fields for insert
  with check (
    exists (
      select 1 from public.studies
      where studies.id = study_fields.study_id
      and studies.user_id = auth.uid()
    )
  );

-- Entries: access via study ownership
create policy "Users can view own entries"
  on public.entries for select
  using (
    exists (
      select 1 from public.studies
      where studies.id = entries.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can create own entries"
  on public.entries for insert
  with check (
    exists (
      select 1 from public.studies
      where studies.id = entries.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can update own entries"
  on public.entries for update
  using (
    exists (
      select 1 from public.studies
      where studies.id = entries.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can delete own entries"
  on public.entries for delete
  using (
    exists (
      select 1 from public.studies
      where studies.id = entries.study_id
      and studies.user_id = auth.uid()
    )
  );

-- Verdicts: access via study ownership
create policy "Users can view own verdicts"
  on public.verdicts for select
  using (
    exists (
      select 1 from public.studies
      where studies.id = verdicts.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can create own verdicts"
  on public.verdicts for insert
  with check (
    exists (
      select 1 from public.studies
      where studies.id = verdicts.study_id
      and studies.user_id = auth.uid()
    )
  );

create policy "Users can update own verdicts"
  on public.verdicts for update
  using (
    exists (
      select 1 from public.studies
      where studies.id = verdicts.study_id
      and studies.user_id = auth.uid()
    )
  );

-- Indexes for performance
create index if not exists idx_studies_user_id on public.studies(user_id);
create index if not exists idx_entries_study_id on public.entries(study_id);
create index if not exists idx_entries_date on public.entries(date);
create index if not exists idx_study_fields_study_id on public.study_fields(study_id);
create index if not exists idx_verdicts_study_id on public.verdicts(study_id);

-- Allow anonymous auth users to read profiles by username (for login)
create policy "Anyone can look up profiles by username"
  on public.profiles for select
  using (true);
