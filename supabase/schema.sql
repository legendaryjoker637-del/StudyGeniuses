-- StudyGenius AI database schema for Supabase
-- Run the complete file in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  full_name text not null,
  faculty text not null,
  department text not null,
  course text not null,
  level text not null,
  admission_number text not null unique,
  session text not null check (session = '2026/2027'),
  password_hash text not null,
  is_free boolean not null default false,
  subscription_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  plan text not null check (plan in ('week','month','year')),
  duration_days integer not null check (duration_days in (7,30,365)),
  issued_to uuid references public.students(id),
  verified_by text not null default 'administrator',
  verified_at timestamptz not null default now(),
  redeemed_by uuid references public.students(id),
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  department text not null,
  question text not null,
  options jsonb not null check (jsonb_array_length(options) = 4),
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  department text not null,
  score integer not null,
  total integer not null,
  quiz_type text not null default 'practice',
  created_at timestamptz not null default now()
);

create or replace view public.department_leaderboard as
select s.full_name, s.department,
       coalesce(sum(a.score), 0)::bigint as total_points,
       count(a.id)::bigint as tests_taken
from public.students s
left join public.quiz_attempts a on a.student_id = s.id
group by s.id, s.full_name, s.department;

-- All app data is accessed through protected Vercel API routes using the
-- Supabase service-role key. Do not expose that key in browser code.
alter table public.students enable row level security;
alter table public.access_codes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter view public.department_leaderboard set (security_invoker = true);

revoke all on public.students from anon, authenticated;
revoke all on public.access_codes from anon, authenticated;
revoke all on public.quiz_questions from anon, authenticated;
revoke all on public.quiz_attempts from anon, authenticated;
revoke all on public.department_leaderboard from anon, authenticated;
grant all on public.students to service_role;
grant all on public.access_codes to service_role;
grant all on public.quiz_questions to service_role;
grant all on public.quiz_attempts to service_role;
grant select on public.department_leaderboard to service_role;
