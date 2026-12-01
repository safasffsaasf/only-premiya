-- Production hardening for ПРЕМИЯ «ONLY».
-- Run after 001_init.sql and 002_fixed_candidates_and_device_limit.sql.

alter table public.participants
  add column if not exists grade smallint,
  add column if not exists class_label text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'participants_grade_eligible') then
    alter table public.participants add constraint participants_grade_eligible
      check (grade is null or grade in (9, 10, 11));
  end if;
end $$;

-- Failed and successful attempts are rate-limited by a server-derived IP hash.
create table if not exists public.vote_rate_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null,
  attempts integer not null default 0
);
alter table public.vote_rate_limits enable row level security;
revoke all on public.vote_rate_limits from anon, authenticated;

-- Merge candidates transactionally; conflicting duplicate votes are retained only once.
create or replace function public.admin_merge_candidates(p_from uuid, p_to uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_from candidates%rowtype; v_to candidates%rowtype; v_moved integer := 0; v_removed integer := 0;
begin
  select * into v_from from candidates where id = p_from for update;
  select * into v_to from candidates where id = p_to for update;
  if not found or v_from.id is null or v_to.id is null then
    raise exception 'Кандидат не найден';
  end if;
  if v_from.id = v_to.id or v_from.nomination_id <> v_to.nomination_id then
    raise exception 'Объединять можно только разных кандидатов одной номинации';
  end if;
  if exists (select 1 from nominations where id = v_from.nomination_id and selection_mode = 'fixed') then
    raise exception 'Утверждённый список этой номинации нельзя объединять';
  end if;
  update votes src set candidate_id = p_to
   where src.candidate_id = p_from
     and not exists (
       select 1 from votes dst
        where dst.participant_id = src.participant_id
          and dst.nomination_id = src.nomination_id
          and dst.candidate_id = p_to
     );
  get diagnostics v_moved = row_count;
  delete from votes where candidate_id = p_from;
  get diagnostics v_removed = row_count;
  delete from candidates where id = p_from;
  return jsonb_build_object('ok', true, 'moved_votes', v_moved, 'removed_duplicate_votes', v_removed);
end; $$;
revoke all on function public.admin_merge_candidates(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_merge_candidates(uuid, uuid) to service_role;

create or replace function public.admin_delete_candidate(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_candidate candidates%rowtype; v_deleted integer := 0;
begin
  select * into v_candidate from candidates where id = p_id for update;
  if not found then raise exception 'Кандидат не найден'; end if;
  if exists (select 1 from nominations where id = v_candidate.nomination_id and selection_mode = 'fixed') then
    raise exception 'Утверждённый список этой номинации нельзя удалять';
  end if;
  delete from votes where candidate_id = p_id;
  get diagnostics v_deleted = row_count;
  delete from candidates where id = p_id;
  return jsonb_build_object('ok', true, 'deleted_votes', v_deleted);
end; $$;
revoke all on function public.admin_delete_candidate(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_candidate(uuid) to service_role;

-- Replace vote submission with eligibility, device uniqueness and per-IP rate limiting.
drop function if exists public.submit_award_vote(text,text,text,text,text);
create function public.submit_award_vote(
  p_code_hash text,
  p_slug text,
  p_candidate text,
  p_normalized text,
  p_device_hash text,
  p_ip_hash text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_participant participants%rowtype;
  v_nom nominations%rowtype;
  v_candidate candidates%rowtype;
  v_attempts integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 or p_device_hash is null or length(p_device_hash) < 32 then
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

  select * into v_participant
    from participants
   where code_hash = p_code_hash and is_active = true
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'INVALID_CODE');
  end if;
  if v_participant.grade is null or v_participant.grade not in (9, 10, 11) then
    return jsonb_build_object('ok', false, 'error', 'NOT_ELIGIBLE');
  end if;

  select * into v_nom from nominations where slug = p_slug;
  if not found then return jsonb_build_object('ok', false, 'error', 'UNKNOWN_NOMINATION'); end if;
  if p_slug in ('king', 'queen') and p_candidate !~* '^[А-ЯЁ][А-ЯЁа-яё-]+ [А-ЯЁ][А-ЯЁа-яё-]+ (9[АБВГ]|10[АБ]|11[АБ])$' then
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
end; $$;
revoke all on function public.submit_award_vote(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_award_vote(text,text,text,text,text,text) to service_role;

-- Restrict access to the new table even if default privileges are changed later.
revoke all on public.vote_rate_limits from anon, authenticated;
