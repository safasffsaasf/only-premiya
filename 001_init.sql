create extension if not exists pgcrypto;
create table if not exists public.nominations (
 id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null,
 description text not null default '', kind text not null check(kind in ('person','class','event')),
 is_open boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.participants (
 id uuid primary key default gen_random_uuid(), code_hash text unique not null,
 created_at timestamptz not null default now(), is_active boolean not null default true
);
create table if not exists public.candidates (
 id uuid primary key default gen_random_uuid(), nomination_id uuid not null references public.nominations(id),
 display_name text not null, normalized_name text not null, is_approved boolean not null default true,
 created_at timestamptz not null default now(), unique(nomination_id,normalized_name)
);
create table if not exists public.votes (
 id uuid primary key default gen_random_uuid(), participant_id uuid not null references public.participants(id),
 nomination_id uuid not null references public.nominations(id), candidate_id uuid not null references public.candidates(id),
 created_at timestamptz not null default now(), unique(participant_id,nomination_id)
);
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz default now());
create table if not exists public.settings (key text primary key, value jsonb not null);
create table if not exists public.audit_log (id bigint generated always as identity primary key, admin_id uuid, action text not null, details jsonb not null default '{}', created_at timestamptz default now());
create index if not exists votes_nomination_idx on public.votes(nomination_id);
create index if not exists votes_candidate_idx on public.votes(candidate_id);

alter table public.nominations enable row level security;
alter table public.participants enable row level security;
alter table public.candidates enable row level security;
alter table public.votes enable row level security;
alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.audit_log enable row level security;
-- No direct table access for anon/authenticated. All operations go through server routes using service role.
revoke all on all tables in schema public from anon, authenticated;

create or replace function public.submit_award_vote(p_code_hash text,p_slug text,p_candidate text,p_normalized text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_participant participants%rowtype; v_nom nominations%rowtype; v_candidate candidates%rowtype;
begin
 select * into v_participant from participants where code_hash=p_code_hash and is_active=true for update;
 if not found then return jsonb_build_object('ok',false,'error','INVALID_CODE'); end if;
 select * into v_nom from nominations where slug=p_slug;
 if not found then return jsonb_build_object('ok',false,'error','UNKNOWN_NOMINATION'); end if;
 if not v_nom.is_open then return jsonb_build_object('ok',false,'error','NOMINATION_CLOSED'); end if;
 if exists(select 1 from settings where key='voting_closed' and value='true'::jsonb) then return jsonb_build_object('ok',false,'error','VOTING_CLOSED'); end if;
 if exists(select 1 from settings where key='voting_closes_at' and (value#>>'{}')::timestamptz < now()) then return jsonb_build_object('ok',false,'error','VOTING_CLOSED'); end if;
 insert into candidates(nomination_id,display_name,normalized_name) values(v_nom.id,p_candidate,p_normalized)
 on conflict(nomination_id,normalized_name) do update set normalized_name=excluded.normalized_name returning * into v_candidate;
 begin
  insert into votes(participant_id,nomination_id,candidate_id) values(v_participant.id,v_nom.id,v_candidate.id);
 exception when unique_violation then return jsonb_build_object('ok',false,'error','ALREADY_VOTED');
 end;
 return jsonb_build_object('ok',true);
end; $$;
revoke all on function public.submit_award_vote(text,text,text,text) from public,anon,authenticated;

do $$ begin
 if not exists(select 1 from public.nominations) then
 insert into public.nominations(slug,title,description,kind) values
 ('king','КОРОЛЬ ШКОЛЫ','Главный представитель школьной харизмы и авторитета.','person'),
 ('queen','КОРОЛЕВА ШКОЛЫ','Главная королева школьной жизни.','person'),
 ('top-student-m','ОТЛИЧНИК ГОДА','Ученик, который заслужил признание своими академическими достижениями.','person'),
 ('top-student-f','ОТЛИЧНИЦА ГОДА','Ученица, которая заслужила признание своими академическими достижениями.','person'),
 ('footballer','ФУТБОЛИСТ ГОДА','Лучший футбольный представитель школы.','person'),
 ('wrestler','БОРЕЦ ГОДА','Ученик, отличившийся в борьбе и спортивных достижениях.','person'),
 ('athlete','ЛЕГКОАТЛЕТ ГОДА','Лучший представитель лёгкой атлетики.','person'),
 ('arrival','ЗАВОЗ ГОДА','Самый запоминающийся завоз или эффектное появление года.','event'),
 ('chaos','БЕСПРЕДЕЛ ГОДА','Самое громкое, необычное или обсуждаемое событие года.','event'),
 ('class','КЛАСС ГОДА','Класс, который больше всего отличился в школьной жизни.','class'),
 ('style','СТИЛЬ ГОДА','Человек с самым узнаваемым и запоминающимся стилем.','person'),
 ('teacher','КЛАССНЫЙ РУКОВОДИТЕЛЬ ГОДА','Учитель, который заслуживает особого признания от своего класса.','person');
 end if;
 insert into settings(key,value) values('voting_closes_at','"2026-12-21T23:59:59+03:00"'),('voting_closed','false'),('live_reveal_index','-1') on conflict(key) do nothing;
end $$;
-- Server-side application uses the service_role key; no browser role can execute this RPC.
grant execute on function public.submit_award_vote(text,text,text,text) to service_role;
