-- TOEIC Reading 互動練習平台 - Supabase 資料表結構（KEN 專屬單人版）
-- 請在 Supabase Dashboard -> SQL Editor 貼上並執行

create table if not exists public.toeic_tests (
  id text primary key,
  label text not null,
  question_count integer not null default 100,
  passages jsonb not null default '{}'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  diagnostics jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.toeic_progress (
  profile_id text not null,
  test_id text not null,
  records jsonb not null default '{}'::jsonb,
  retry_queue jsonb not null default '[]'::jsonb,
  streak integer not null default 0,
  best_streak integer not null default 0,
  ui_state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (profile_id, test_id)
);

-- 若已建立舊版 toeic_progress，補上 ui_state 欄位
alter table public.toeic_progress
  add column if not exists ui_state jsonb not null default '{}'::jsonb;

create index if not exists idx_toeic_progress_profile
  on public.toeic_progress (profile_id);

-- 完整操作紀錄資料表
create table if not exists public.toeic_activity_logs (
  id bigint generated always as identity primary key,
  profile_id text not null default 'KEN',
  action text not null,
  test_id text,
  question_id integer,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_toeic_activity_logs_profile_time
  on public.toeic_activity_logs (profile_id, created_at desc);

alter table public.toeic_tests enable row level security;
alter table public.toeic_progress enable row level security;
alter table public.toeic_activity_logs enable row level security;

drop policy if exists "Public read toeic_tests" on public.toeic_tests;
create policy "Public read toeic_tests"
  on public.toeic_tests for select
  using (true);

drop policy if exists "Sync code access toeic_progress" on public.toeic_progress;
create policy "Sync code access toeic_progress"
  on public.toeic_progress for all
  using (true)
  with check (true);

drop policy if exists "Allow KEN activity logs" on public.toeic_activity_logs;
create policy "Allow KEN activity logs"
  on public.toeic_activity_logs for all
  using (true)
  with check (true);
