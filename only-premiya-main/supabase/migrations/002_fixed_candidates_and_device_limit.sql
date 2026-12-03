-- Adds fixed candidate lists and a persistent device-level duplicate-vote guard.
alter table public.nominations add column if not exists selection_mode text not null default 'free' check (selection_mode in ('free','fixed'));
alter table public.votes add column if not exists device_hash text;
create unique index if not exists votes_device_nomination_unique on public.votes(device_hash, nomination_id) where device_hash is not null;

-- Mark nominations with administrator-approved candidate lists.
update public.nominations set selection_mode='fixed' where slug in ('top-student-m','top-student-f','footballer','wrestler','athlete','class','teacher');

-- Seed the approved options. Normalization matches lib/normalize.ts (NFKC, trim, spaces, lowercase).
with seed(slug, display_name) as (values
 ('top-student-m','Попов Никита 11А'),('top-student-m','Ризаев Виктор 11А'),('top-student-m','Егор Ширма 11А'),('top-student-m','Максатов Матвей 11А'),('top-student-m','Матвей Хрусталев 9Г'),('top-student-m','Куклин Максим 9Б'),
 ('top-student-f','Юдина Арина 11А'),('top-student-f','Хромых Олеся 11А'),('top-student-f','Душкина Дарья 11А'),('top-student-f','Лесных Екатерина 11А'),('top-student-f','Письеукова Анастасия 11Б'),('top-student-f','Вдовенко Алеся 11Б'),('top-student-f','Куликова Арина 9А'),('top-student-f','Покатаева Мария 9Б'),('top-student-f','Гончарова Ксения 9Б'),
 ('footballer','Щепакин Юрий 11А'),('footballer','Ризаев Виктор 11А'),('footballer','Афанасьев Кирилл 11А'),('footballer','Малашенко Никита 11А'),('footballer','Лебедев Максим 10А'),('footballer','Кузнецов Дмитрий 10Б'),('footballer','Пашенцев Евгений 10Б'),('footballer','Зеленский Денис 10Б'),('footballer','Смирнов Тимофей 10Б'),('footballer','Ильчишин Илья 10Б'),('footballer','Коновалов Артём 9А'),('footballer','Каширский Данил 9А'),('footballer','Сыров Дмитрий 9А'),('footballer','Щербаков Павел 9В'),('footballer','Шестопалов Арсений 9В'),('footballer','Кирдяшев Максим 9В'),('footballer','Матвей Хрусталев 9Г'),('footballer','Лосев Трифон 9Г'),
 ('wrestler','Королецкий Максим 11А'),('wrestler','Кузнецов Юрий 11А'),('wrestler','Казьмин Егор 10А'),('wrestler','Давыдов Артём 9А'),('wrestler','Лабазов Магомед 9Б'),('wrestler','Воскобоев Владимир 9Б'),('wrestler','Бычков Максим 9Б'),
 ('athlete','Максатов Матвей 11А'),('athlete','Попов Никита 11А'),('athlete','Кутуля Иван 11А'),
 ('class','11 А'),('class','11 Б'),('class','10 А'),('class','10 Б'),('class','9 А'),('class','9 Б'),('class','9 В'),('class','9 Г'),
 ('teacher','Сидорова Юлия Сергеевна'),('teacher','Вахнина Оксана Анатольевна'),('teacher','Штанько Ольга Витальевна'),('teacher','Болдырева Валентина Викторовна'),('teacher','Подгорная Галина Александровна'),('teacher','Мариехум Людмила Ивановна'),('teacher','Петренко Алефтина Анатольевна'),('teacher','Бражникова Наталья Николаевна')
)
insert into public.candidates(nomination_id,display_name,normalized_name,is_approved)
select n.id,s.display_name,lower(regexp_replace(trim(s.display_name),'\s+',' ','g')),true
from seed s join public.nominations n on n.slug=s.slug
on conflict(nomination_id,normalized_name) do update set display_name=excluded.display_name,is_approved=true;

-- Replace the RPC so every accepted vote is bound to both participant code and browser device.
drop function if exists public.submit_award_vote(text,text,text,text);
drop function if exists public.submit_award_vote(text,text,text,text,text);
create function public.submit_award_vote(p_code_hash text,p_slug text,p_candidate text,p_normalized text,p_device_hash text)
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
 if v_nom.selection_mode='fixed' then
   select * into v_candidate from candidates where nomination_id=v_nom.id and normalized_name=p_normalized and is_approved=true;
   if not found then return jsonb_build_object('ok',false,'error','INVALID_CANDIDATE'); end if;
 else
   insert into candidates(nomination_id,display_name,normalized_name) values(v_nom.id,p_candidate,p_normalized)
   on conflict(nomination_id,normalized_name) do update set normalized_name=excluded.normalized_name returning * into v_candidate;
 end if;
 begin
  insert into votes(participant_id,nomination_id,candidate_id,device_hash) values(v_participant.id,v_nom.id,v_candidate.id,p_device_hash);
 exception when unique_violation then
  if exists(select 1 from votes where device_hash=p_device_hash and nomination_id=v_nom.id) then
    return jsonb_build_object('ok',false,'error','DEVICE_ALREADY_VOTED');
  end if;
  return jsonb_build_object('ok',false,'error','ALREADY_VOTED');
 end;
 return jsonb_build_object('ok',true);
end; $$;
revoke all on function public.submit_award_vote(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.submit_award_vote(text,text,text,text,text) to service_role;
