-- ============================================================================
-- Portfolio Editorial Telemetry & Workbench Notes Schema (Supabase PostgreSQL)
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Site Metrics Table
create table if not exists public.site_metrics (
  key text primary key,
  count bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- Seed canonical portfolio visit counter row safely
insert into public.site_metrics (key, count)
values ('portfolio_visits', 0)
on conflict (key) do nothing;

-- 2. Atomic Visit Increment RPC (concurrency-safe under serverless traffic)
create or replace function public.increment_site_visits()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count bigint;
begin
  insert into public.site_metrics (key, count, updated_at)
  values ('portfolio_visits', 1, now())
  on conflict (key)
  do update set
    count = public.site_metrics.count + 1,
    updated_at = now()
  returning count into next_count;

  return next_count;
end;
$$;

-- Restrict direct public execution of the increment RPC to service_role only
revoke all on function public.increment_site_visits() from public;
grant execute on function public.increment_site_visits() to service_role;

-- 3. Visitor Notes Table (Workbench Notes Guestbook)
create table if not exists public.visitor_notes (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(trim(author_name)) between 2 and 32),
  author_role text not null default 'Visitor' check (
    author_role in ('Visitor', 'Designer', 'Developer', 'Collaborator', 'Recruiter')
  ),
  message text not null check (char_length(trim(message)) between 4 and 180),
  ip_hash text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- Index for fast public listing (latest visible notes) and cold-start-safe IP rate limiting
create index if not exists idx_visitor_notes_visible_created_at
  on public.visitor_notes (created_at desc)
  where is_visible = true;

create index if not exists idx_visitor_notes_ip_hash_created_at
  on public.visitor_notes (ip_hash, created_at desc)
  where ip_hash is not null;

-- 4. Explicit Schema, Table & Function Privileges
-- Required on Supabase projects with tightened default privileges or modern sb_secret_* keys.
grant usage on schema public to anon, authenticated, service_role;
grant select on table public.site_metrics, public.visitor_notes to anon, authenticated;
grant all on table public.site_metrics, public.visitor_notes to service_role;
revoke all on function public.increment_site_visits() from public;
grant execute on function public.increment_site_visits() to service_role;

-- 5. Row Level Security (RLS)
-- Public roles may only read safe metrics & visible notes; all writes occur via
-- server-side Next.js Route Handlers authenticated with SUPABASE_SERVICE_ROLE_KEY.
alter table public.site_metrics enable row level security;
alter table public.visitor_notes enable row level security;

drop policy if exists "Public can read site metrics" on public.site_metrics;
create policy "Public can read site metrics"
  on public.site_metrics
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read visible visitor notes" on public.visitor_notes;
create policy "Public can read visible visitor notes"
  on public.visitor_notes
  for select
  to anon, authenticated
  using (is_visible = true);

-- 6. Hardened, Rate-Limited Note Creation RPC (SECURITY DEFINER)
-- Enforces length bounds, role whitelisting, link blocking, and atomic 60-minute
-- IP-hash rate limiting (max 2 notes/hour) directly inside PostgreSQL so Next.js
-- Route Handlers can save notes reliably whether Vercel uses service_role/sb_secret_*
-- or anon/sb_publishable_* keys, while keeping raw table INSERTs locked down.
create or replace function public.create_visitor_note(
  p_author_name text,
  p_author_role text,
  p_message text,
  p_ip_hash text
)
returns table (
  id uuid,
  author_name text,
  author_role text,
  message text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(regexp_replace(coalesce(p_author_name, ''), '\s+', ' ', 'g'));
  v_role text := trim(coalesce(nullif(trim(coalesce(p_author_role, '')), ''), 'Visitor'));
  v_msg  text := trim(regexp_replace(coalesce(p_message, ''), '\s+', ' ', 'g'));
  v_ip   text := nullif(trim(coalesce(p_ip_hash, '')), '');
  v_recent_count integer := 0;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 32 then
    raise exception 'Invalid author_name length' using errcode = '22023';
  end if;

  if v_role not in ('Visitor', 'Designer', 'Developer', 'Collaborator', 'Recruiter') then
    raise exception 'Invalid author_role' using errcode = '22023';
  end if;

  if char_length(v_msg) < 4 or char_length(v_msg) > 180 then
    raise exception 'Invalid message length' using errcode = '22023';
  end if;

  if v_name ~* '(https?://|ftp://|\mwww\.)' or v_msg ~* '(https?://|ftp://|\mwww\.)' then
    raise exception 'Links are not permitted' using errcode = '22023';
  end if;

  if v_ip is not null then
    select count(*)::integer
      into v_recent_count
      from public.visitor_notes vn
     where vn.ip_hash = v_ip
       and vn.created_at >= (now() - interval '60 minutes');

    if v_recent_count >= 2 then
      raise exception 'Rate limit reached' using errcode = 'P0429';
    end if;
  end if;

  return query
  insert into public.visitor_notes as vn (
    author_name,
    author_role,
    message,
    ip_hash,
    is_visible
  )
  values (v_name, v_role, v_msg, v_ip, true)
  returning vn.id, vn.author_name, vn.author_role, vn.message, vn.created_at;
end;
$$;

revoke all on function public.create_visitor_note(text, text, text, text) from public;
grant execute on function public.create_visitor_note(text, text, text, text) to anon, authenticated, service_role;

-- ============================================================================
-- PASS 2: PORTFOLIO CMS TABLES & SUPABASE STORAGE (portfolio-media)
-- Idempotent migration: safe to re-run in Supabase SQL Editor without data loss.
-- ============================================================================

-- 7. Portfolio Profile (Single-Row JSONB Document: Hero, Bio, Workflow, Skills, Tools, Avatar)
create table if not exists public.portfolio_profile (
  id text primary key default 'main',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 8. Portfolio Projects (Client, Hobbyist, Editorial)
create table if not exists public.portfolio_projects (
  id text primary key,
  section text not null check (section in ('client', 'hobbyist', 'editorial')),
  sort_order int not null default 0,
  is_visible boolean not null default true,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_portfolio_projects_section_order
  on public.portfolio_projects (section, sort_order asc);

create index if not exists idx_portfolio_projects_visible_order
  on public.portfolio_projects (sort_order asc)
  where is_visible = true;

-- 9. Portfolio Certificates (E-Certificates & PDF Credentials)
create table if not exists public.portfolio_certificates (
  id text primary key,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_portfolio_certificates_visible_order
  on public.portfolio_certificates (sort_order asc)
  where is_visible = true;

-- 10. Explicit Table Privileges for CMS Tables
-- Public/anon reads visible portfolio data; writes strictly occur via server-side service_role key.
grant select on table
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_certificates
  to anon, authenticated;

grant all on table
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_certificates
  to service_role;

-- 11. Row Level Security (RLS) for CMS Tables
alter table public.portfolio_profile enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.portfolio_certificates enable row level security;

drop policy if exists "Public can read portfolio profile" on public.portfolio_profile;
create policy "Public can read portfolio profile"
  on public.portfolio_profile
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read visible portfolio projects" on public.portfolio_projects;
create policy "Public can read visible portfolio projects"
  on public.portfolio_projects
  for select
  to anon, authenticated
  using (is_visible = true);

drop policy if exists "Public can read visible portfolio certificates" on public.portfolio_certificates;
create policy "Public can read visible portfolio certificates"
  on public.portfolio_certificates
  for select
  to anon, authenticated
  using (is_visible = true);

-- 12. Supabase Storage Bucket: portfolio-media (Public Read, Server-Only Service-Role Writes)
-- Uploads are validated (webp, png, jpg/jpeg, pdf <= 5MB; glb <= 10MB + magic-byte checks)
-- and performed exclusively inside POST /api/admin/upload using SUPABASE_SERVICE_ROLE_KEY.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-media',
  'portfolio-media',
  true,
  10485760,
  array[
    'image/webp',
    'image/png',
    'image/jpeg',
    'application/pdf',
    'model/gltf-binary',
    'application/octet-stream'
  ]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = array[
    'image/webp',
    'image/png',
    'image/jpeg',
    'application/pdf',
    'model/gltf-binary',
    'application/octet-stream'
  ];

drop policy if exists "Public can view portfolio media" on storage.objects;
create policy "Public can view portfolio media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'portfolio-media');

-- 13. Currently Building (WIP) Table — Strictly Opt-In, Zero Seeded Fallbacks
-- Hidden on the public portfolio whenever 0 rows have is_visible = true.
create table if not exists public.current_work (
  id text primary key,
  title text not null check (char_length(trim(title)) between 1 and 120),
  stage text not null default 'In Development' check (char_length(trim(stage)) between 1 and 48),
  summary text not null default '' check (char_length(summary) <= 600),
  current_focus text not null default '' check (char_length(current_focus) <= 240),
  stack text[] not null default '{}',
  preview_image_url text,
  repo_url text,
  is_visible boolean not null default false,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_current_work_visible_order
  on public.current_work (sort_order asc, updated_at desc)
  where is_visible = true;

grant select on table public.current_work to anon, authenticated;
grant all on table public.current_work to service_role;

alter table public.current_work enable row level security;

drop policy if exists "Public can read visible current work" on public.current_work;
create policy "Public can read visible current work"
  on public.current_work
  for select
  to anon, authenticated
  using (is_visible = true);

-- ============================================================================
-- PASS 3: ENCRYPTED ADMIN SECRETS, 3D AI COMPANION LOGS & AI CRON AUTOMATION
-- Strictly service_role only (RLS enabled with ZERO public/anon policies).
-- Idempotent migration: safe to re-run in Supabase SQL Editor without data loss.
-- ============================================================================

-- 14. Encrypted Admin Secrets (e.g., Gemini API Key encrypted via AES-256-GCM)
create table if not exists public.admin_secrets (
  key text primary key,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_hint text not null default '',
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 15. Anonymized 3D Companion Visitor Q&A Logs (rate limiting + FAQ mining)
create table if not exists public.companion_chat_logs (
  id uuid primary key default gen_random_uuid(),
  session_hash text not null,
  ip_hash text,
  user_message text not null check (char_length(user_message) <= 600),
  assistant_reply text not null check (char_length(assistant_reply) <= 2400),
  mode text not null default 'faq_fallback' check (mode in ('gemini', 'faq_fallback')),
  model text,
  actions_json jsonb not null default '[]'::jsonb,
  promoted_to_faq boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_companion_chat_logs_ip_created_at
  on public.companion_chat_logs (ip_hash, created_at desc)
  where ip_hash is not null;

create index if not exists idx_companion_chat_logs_created_at
  on public.companion_chat_logs (created_at desc);

-- 16. Database-Driven AI Cron Jobs (triggered via /api/cron/ai-dispatch or manual Run Now)
create table if not exists public.ai_cron_jobs (
  id text primary key,
  name text not null check (char_length(trim(name)) between 2 and 100),
  job_type text not null check (
    job_type in (
      'notes_moderation',
      'chat_faq_drafter',
      'github_wip_drafter',
      'portfolio_seo_audit',
      'custom_prompt'
    )
  ),
  cron_expr text not null check (char_length(trim(cron_expr)) between 9 and 64),
  timezone text not null default 'Asia/Manila',
  enabled boolean not null default true,
  execution_mode text not null default 'approval_queue' check (
    execution_mode in ('approval_queue', 'auto_apply_safe')
  ),
  prompt_override text,
  config_json jsonb not null default '{}'::jsonb,
  last_run_at timestamptz,
  next_run_at timestamptz,
  last_status text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_cron_jobs_due
  on public.ai_cron_jobs (next_run_at asc)
  where enabled = true;

-- 17. AI Job Execution History Logs
create table if not exists public.ai_job_runs (
  id uuid primary key default gen_random_uuid(),
  job_id text references public.ai_cron_jobs (id) on delete cascade,
  trigger_source text not null default 'manual' check (trigger_source in ('cron', 'manual')),
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed', 'skipped')),
  summary text,
  tokens_used int,
  error_message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_ai_job_runs_started_at
  on public.ai_job_runs (started_at desc);

-- 18. AI Proposals Safe Approval Queue (with reversible auto_applied support)
create table if not exists public.ai_proposals (
  id uuid primary key default gen_random_uuid(),
  job_id text references public.ai_cron_jobs (id) on delete set null,
  run_id uuid references public.ai_job_runs (id) on delete set null,
  target_type text not null check (
    target_type in (
      'faq_entry',
      'current_work_draft',
      'note_moderation',
      'copy_suggestion',
      'studio_digest'
    )
  ),
  title text not null check (char_length(trim(title)) between 2 and 160),
  rationale text not null default '' check (char_length(rationale) <= 1000),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'dismissed', 'auto_applied', 'reverted')
  ),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_ai_proposals_status_created_at
  on public.ai_proposals (status, created_at desc);

-- Lock down all Pass 3 tables strictly to service_role (zero anon/authenticated access)
revoke all on table
  public.admin_secrets,
  public.companion_chat_logs,
  public.ai_cron_jobs,
  public.ai_job_runs,
  public.ai_proposals
  from public, anon, authenticated;

grant all on table
  public.admin_secrets,
  public.companion_chat_logs,
  public.ai_cron_jobs,
  public.ai_job_runs,
  public.ai_proposals
  to service_role;

alter table public.admin_secrets enable row level security;
alter table public.companion_chat_logs enable row level security;
alter table public.ai_cron_jobs enable row level security;
alter table public.ai_job_runs enable row level security;
alter table public.ai_proposals enable row level security;

-- ============================================================================
-- PASS 4: VISITOR NOTES STAMPS, PAPER STOCK & OWNER REPLIES
-- Idempotent migration: safe to re-run in Supabase SQL Editor without data loss.
-- ============================================================================

alter table public.visitor_notes
  add column if not exists stamp_id text;

alter table public.visitor_notes
  add column if not exists paper_stock text;

alter table public.visitor_notes
  add column if not exists owner_reply text;

alter table public.visitor_notes
  add column if not exists owner_reply_at timestamptz;

create or replace function public.create_visitor_note(
  p_author_name text,
  p_author_role text,
  p_message text,
  p_ip_hash text,
  p_stamp_id text default null,
  p_paper_stock text default null
)
returns table (
  id uuid,
  author_name text,
  author_role text,
  message text,
  stamp_id text,
  paper_stock text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name  text := trim(regexp_replace(coalesce(p_author_name, ''), '\s+', ' ', 'g'));
  v_role  text := trim(coalesce(nullif(trim(coalesce(p_author_role, '')), ''), 'Visitor'));
  v_msg   text := trim(regexp_replace(coalesce(p_message, ''), '\s+', ' ', 'g'));
  v_ip    text := nullif(trim(coalesce(p_ip_hash, '')), '');
  v_stamp text := nullif(trim(coalesce(p_stamp_id, '')), '');
  v_stock text := nullif(trim(coalesce(p_paper_stock, '')), '');
  v_recent_count integer := 0;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 32 then
    raise exception 'Invalid author_name length' using errcode = '22023';
  end if;

  if v_role not in ('Visitor', 'Designer', 'Developer', 'Collaborator', 'Recruiter') then
    raise exception 'Invalid author_role' using errcode = '22023';
  end if;

  if char_length(v_msg) < 4 or char_length(v_msg) > 180 then
    raise exception 'Invalid message length' using errcode = '22023';
  end if;

  if v_name ~* '(https?://|ftp://|\mwww\.)' or v_msg ~* '(https?://|ftp://|\mwww\.)' then
    raise exception 'Links are not permitted' using errcode = '22023';
  end if;

  if v_stamp is not null and v_stamp not in ('spark', 'coffee', 'terminal', 'flower', 'cassette', 'star') then
    v_stamp := null;
  end if;

  if v_stock is not null and v_stock not in (
    'thermal-white', 'archive-cream', 'blueprint-grid', 'botanical-kraft', 'inverted-carbon',
    'vellum', 'cream', 'slate', 'charcoal'
  ) then
    v_stock := null;
  end if;

  if v_ip is not null then
    select count(*)::integer
      into v_recent_count
      from public.visitor_notes vn
     where vn.ip_hash = v_ip
       and vn.created_at >= (now() - interval '60 minutes');

    if v_recent_count >= 2 then
      raise exception 'Rate limit reached' using errcode = 'P0429';
    end if;
  end if;

  return query
  insert into public.visitor_notes as vn (
    author_name,
    author_role,
    message,
    ip_hash,
    stamp_id,
    paper_stock,
    is_visible
  )
  values (v_name, v_role, v_msg, v_ip, v_stamp, v_stock, true)
  returning vn.id, vn.author_name, vn.author_role, vn.message, vn.stamp_id, vn.paper_stock, vn.created_at;
end;
$$;

revoke all on function public.create_visitor_note(text, text, text, text, text, text) from public;
grant execute on function public.create_visitor_note(text, text, text, text, text, text) to anon, authenticated, service_role;



