-- ============================================================================
-- web3ai Cheer App — Pitch mode schema (8 presenters × student/company split)
--
-- Adds a new "pitch" data model on top of the existing cheer_* tables.
-- Existing cheer tables are untouched — this is additive.
--
-- Design:
--   * pitch_presenters : 8 fixed presenters (P1..P8) with two counters
--                        (student_taps + company_taps). Data is never
--                        implicitly reset — each row accumulates across the
--                        whole event so nothing is lost.
--   * pitch_event      : singleton row (id = 1) that tracks which presenter
--                        is currently active and whether tapping is open.
--   * pitch_tap RPC    : atomic UPDATE, gated on event.status = 'live' AND
--                        the active_presenter_id matching. Prevents cross-
--                        contamination when switching presenters.
--
-- Apply once. Idempotent.
-- ============================================================================

-- ── Tables ────────────────────────────────────────────────────────────────────

create table if not exists public.pitch_presenters (
  id            text primary key,                     -- 'P1'..'P8'
  display_order int  not null unique,
  name          text not null default '',
  student_taps  bigint not null default 0,
  company_taps  bigint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.pitch_event (
  id                  int primary key check (id = 1),
  active_presenter_id text references public.pitch_presenters(id) on delete set null,
  status              text not null default 'pending',  -- 'pending' | 'live' | 'ended'
  started_at          timestamptz,
  updated_at          timestamptz not null default now()
);

-- Seed singleton row + 8 presenters (idempotent)
insert into public.pitch_event (id) values (1) on conflict (id) do nothing;

insert into public.pitch_presenters (id, display_order, name) values
  ('P1', 1, '登壇者1'),
  ('P2', 2, '登壇者2'),
  ('P3', 3, '登壇者3'),
  ('P4', 4, '登壇者4'),
  ('P5', 5, '登壇者5'),
  ('P6', 6, '登壇者6'),
  ('P7', 7, '登壇者7'),
  ('P8', 8, '登壇者8')
on conflict (id) do nothing;

-- ── RLS ───────────────────────────────────────────────────────────────────────

alter table public.pitch_presenters enable row level security;
alter table public.pitch_event      enable row level security;

drop policy if exists "pitch_presenters_read" on public.pitch_presenters;
create policy "pitch_presenters_read" on public.pitch_presenters
  for select using (true);

drop policy if exists "pitch_event_read" on public.pitch_event;
create policy "pitch_event_read" on public.pitch_event
  for select using (true);

-- ── Tap RPC (hot path) ────────────────────────────────────────────────────────
-- Gated on:
--   1. pitch_event.status = 'live'
--   2. pitch_event.active_presenter_id = p_presenter_id
-- Returns jsonb with new counters or null / error object.

create or replace function public.pitch_tap(
  p_presenter_id text,
  p_user_type    text,
  p_delta        int
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student bigint;
  v_company bigint;
  v_status  text;
  v_active  text;
begin
  if p_delta < 1 or p_delta > 60 then
    raise exception 'pitch_tap: invalid delta %', p_delta;
  end if;
  if p_user_type not in ('student', 'company') then
    raise exception 'pitch_tap: invalid user_type %', p_user_type;
  end if;

  select status, active_presenter_id into v_status, v_active
    from public.pitch_event where id = 1;

  if v_status is null or v_status <> 'live' then
    return null;
  end if;
  if v_active is null or v_active <> p_presenter_id then
    return jsonb_build_object('error', 'not_active');
  end if;

  update public.pitch_presenters
    set student_taps = case when p_user_type = 'student' then student_taps + p_delta else student_taps end,
        company_taps = case when p_user_type = 'company' then company_taps + p_delta else company_taps end,
        updated_at   = now()
    where id = p_presenter_id
    returning student_taps, company_taps into v_student, v_company;

  if v_student is null then
    return jsonb_build_object('error', 'presenter_not_found');
  end if;

  return jsonb_build_object(
    'presenter_id', p_presenter_id,
    'student_taps', v_student,
    'company_taps', v_company,
    'total',        v_student + v_company
  );
end $$;

grant execute on function public.pitch_tap(text, text, int) to anon, authenticated;

-- ── Admin RPCs ────────────────────────────────────────────────────────────────

create or replace function public.pitch_set_presenter_name(
  p_id text, p_name text
) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.pitch_presenters
    set name = coalesce(p_name, ''),
        updated_at = now()
    where id = p_id;
end $$;
grant execute on function public.pitch_set_presenter_name(text, text) to anon, authenticated;

create or replace function public.pitch_set_active(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.pitch_event
    set active_presenter_id = p_id,
        updated_at = now()
    where id = 1;
end $$;
grant execute on function public.pitch_set_active(text) to anon, authenticated;

create or replace function public.pitch_set_status(p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('pending', 'live', 'ended') then
    raise exception 'pitch_set_status: invalid status %', p_status;
  end if;
  update public.pitch_event
    set status = p_status,
        started_at = case
          when p_status = 'live' and started_at is null then now()
          else started_at
        end,
        updated_at = now()
    where id = 1;
end $$;
grant execute on function public.pitch_set_status(text) to anon, authenticated;

-- Zero out one presenter (safety valve if a test tap contaminated a row)
create or replace function public.pitch_reset_presenter(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.pitch_presenters
    set student_taps = 0,
        company_taps = 0,
        updated_at   = now()
    where id = p_id;
end $$;
grant execute on function public.pitch_reset_presenter(text) to anon, authenticated;

-- Zero out ALL presenters. Destructive — admin UI should confirm before calling.
-- WHERE id IS NOT NULL satisfies Supabase's "no WHERE-less UPDATE" safeguard
-- while still matching every row (id is the PK so it's never null).
create or replace function public.pitch_reset_all()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.pitch_presenters
    set student_taps = 0,
        company_taps = 0,
        updated_at   = now()
    where id is not null;
end $$;
grant execute on function public.pitch_reset_all() to anon, authenticated;
