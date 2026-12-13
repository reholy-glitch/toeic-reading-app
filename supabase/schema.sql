-- TOEIC Reading 互動練習平台 - Supabase 資料表結構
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
  updated_at timestamptz not null default now(),
  primary key (profile_id, test_id)
);

create index if not exists idx_toeic_progress_profile
  on public.toeic_progress (profile_id);

-- 若僅透過 Vercel Serverless 後端 (SUPABASE_SERVICE_ROLE_KEY) 存取，
-- 可維持 RLS 關閉或僅允許 service_role。以下示範開啟 RLS 但允許 anon 讀寫同步代碼：
alter table public.toeic_tests enable row level security;
alter table public.toeic_progress enable row level security;

drop policy if exists "Public read toeic_tests" on public.toeic_tests;
create policy "Public read toeic_tests"
  on public.toeic_tests for select
  using (true);

drop policy if exists "Sync code access toeic_progress" on public.toeic_progress;
create policy "Sync code access toeic_progress"
  on public.toeic_progress for all
  using (true)
  with check (true);
