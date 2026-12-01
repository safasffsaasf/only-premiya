-- ONLY registration: one account per normalized surname + first name + class.
-- Run after 001_init.sql, 002_fixed_candidates_and_device_limit.sql and 003_hardening_and_eligibility.sql.
alter table public.participants
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists registration_key text,
  add column if not exists class_label text;

create unique index if not exists participants_registration_key_uidx
  on public.participants(registration_key)
  where registration_key is not null;

comment on column public.participants.registration_key is 'SHA-256 of normalized surname, first name and class; unique registration constraint.';

-- The registration API uses the service-role key only. Public clients must not read participant identities.
revoke all on public.participants from anon, authenticated;
