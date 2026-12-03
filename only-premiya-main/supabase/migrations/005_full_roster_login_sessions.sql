-- Additive upgrade for the existing ONLY-PREMIYA database.
-- Keeps existing Supabase project, tables, nominations, admins and settings.
-- Run once after migrations 001-004 (or after the equivalent schema already installed).

create table if not exists public.participant_sessions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  session_hash text not null unique,
  device_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists participant_sessions_participant_idx
  on public.participant_sessions(participant_id);
create index if not exists participant_sessions_device_idx
  on public.participant_sessions(device_hash);
alter table public.participant_sessions enable row level security;
revoke all on public.participant_sessions from anon, authenticated;

-- Private school roster. Student names are deliberately NOT committed to GitHub.
create table if not exists public.student_roster (
  id bigint generated always as identity primary key,
  last_name text not null,
  first_name text not null,
  class_label text not null,
  grade smallint not null check (grade between 1 and 11),
  normalized_last_name text not null,
  normalized_first_name text not null,
  unique (normalized_last_name, normalized_first_name, class_label)
);
alter table public.student_roster enable row level security;
revoke all on public.student_roster from anon, authenticated;

-- Ensure the columns introduced by migration 004 exist without resetting any data.
alter table public.participants
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists registration_key text,
  add column if not exists class_label text,
  add column if not exists personal_code_issued_at timestamptz;
create unique index if not exists participants_registration_key_uidx
  on public.participants(registration_key) where registration_key is not null;

-- Voters now include every grade in the school roster (1-11).
do $$
declare c record;
begin
  -- Remove older 9-11-only CHECK constraints, including manually renamed copies.
  for c in
    select conname, pg_get_constraintdef(oid) as definition
      from pg_constraint
     where conrelid = 'public.participants'::regclass and contype = 'c'
  loop
    if lower(c.definition) like '%grade%'
       and lower(c.definition) like '%9%'
       and lower(c.definition) like '%10%'
       and lower(c.definition) like '%11%'
       and (lower(c.definition) like '%any (array%' or lower(c.definition) like '%in (9%') then
      execute format('alter table public.participants drop constraint %I', c.conname);
    end if;
  end loop;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.participants'::regclass
      and conname = 'participants_grade_1_11'
  ) then
    alter table public.participants
      add constraint participants_grade_1_11 check (grade is null or grade between 1 and 11);
  end if;
end $$;

-- Session hash identifies the logged-in participant; device hash separately
-- prevents multiple profiles voting from the same browser in one nomination.
drop function if exists public.submit_award_vote(text,text,text,text,text,text);
create function public.submit_award_vote(
  p_code_hash text,
  p_slug text,
  p_candidate text,
  p_normalized text,
  p_device_hash text,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant participants%rowtype;
  v_nom nominations%rowtype;
  v_candidate candidates%rowtype;
  v_attempts integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32
     or p_device_hash is null or length(p_device_hash) < 32
     or p_code_hash is null or length(p_code_hash) < 32 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST');
  end if;

  insert into vote_rate_limits(ip_hash, window_started_at, attempts)
  values (p_ip_hash, date_trunc('minute', now()), 1)
  on conflict (ip_hash) do update
    set attempts = case
      when vote_rate_limits.window_started_at < date_trunc('minute', now()) then 1
      else vote_rate_limits.attempts + 1
    end,
    window_started_at = case
      when vote_rate_limits.window_started_at < date_trunc('minute', now()) then date_trunc('minute', now())
      else vote_rate_limits.window_started_at
    end
  returning attempts into v_attempts;

  if v_attempts > 300 then
    return jsonb_build_object('ok', false, 'error', 'RATE_LIMITED');
  end if;

  select p.* into v_participant
    from participant_sessions s
    join participants p on p.id = s.participant_id
   where s.session_hash = p_code_hash
     and s.device_hash = p_device_hash
     and s.expires_at > now()
     and p.is_active = true
   for update of p;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'INVALID_CODE');
  end if;
  if v_participant.grade is null or v_participant.grade not between 1 and 11 then
    return jsonb_build_object('ok', false, 'error', 'NOT_ELIGIBLE');
  end if;

  select * into v_nom from nominations where slug = p_slug;
  if not found then return jsonb_build_object('ok', false, 'error', 'UNKNOWN_NOMINATION'); end if;

  if p_slug in ('king', 'queen')
     and p_candidate !~* '^[А-ЯЁ][А-ЯЁа-яё-]+ [А-ЯЁ][А-ЯЁа-яё-]+ (9[АБВГН]|10[АБ]|11[АБ])$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_ROYAL_FORMAT');
  end if;

  if not v_nom.is_open then return jsonb_build_object('ok', false, 'error', 'NOMINATION_CLOSED'); end if;
  if exists(select 1 from settings where key = 'voting_closed' and value = 'true'::jsonb) then
    return jsonb_build_object('ok', false, 'error', 'VOTING_CLOSED');
  end if;
  if exists(select 1 from settings where key = 'voting_closes_at' and (value #>> '{}')::timestamptz < now()) then
    return jsonb_build_object('ok', false, 'error', 'VOTING_CLOSED');
  end if;

  if v_nom.selection_mode = 'fixed' then
    select * into v_candidate from candidates
     where nomination_id = v_nom.id and normalized_name = p_normalized and is_approved = true;
    if not found then return jsonb_build_object('ok', false, 'error', 'INVALID_CANDIDATE'); end if;
  else
    insert into candidates(nomination_id, display_name, normalized_name, is_approved)
    values(v_nom.id, p_candidate, p_normalized, false)
    on conflict(nomination_id, normalized_name) do update
      set normalized_name = excluded.normalized_name
    returning * into v_candidate;
  end if;

  begin
    insert into votes(participant_id, nomination_id, candidate_id, device_hash)
    values(v_participant.id, v_nom.id, v_candidate.id, p_device_hash);
  exception when unique_violation then
    if exists(select 1 from votes where device_hash = p_device_hash and nomination_id = v_nom.id) then
      return jsonb_build_object('ok', false, 'error', 'DEVICE_ALREADY_VOTED');
    end if;
    return jsonb_build_object('ok', false, 'error', 'ALREADY_VOTED');
  end;

  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.submit_award_vote(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_award_vote(text,text,text,text,text,text) to service_role;
