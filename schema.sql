-- Run once in Supabase: SQL Editor -> New query -> paste -> Run
create table if not exists responses (
  id          bigint generated always as identity primary key,
  survey_id   text not null default 'event1',
  device_id   uuid not null,
  question_id smallint not null check (question_id in (1,2)),
  answer      text not null check (answer in
    ('Strongly agree','Agree','Neutral','Disagree','Strongly disagree')),
  created_at  timestamptz default now(),
  unique (survey_id, device_id, question_id)   -- one vote per phone per question
);

alter table responses enable row level security;
drop policy if exists "anyone can submit" on responses;
drop policy if exists "anyone can read"   on responses;
create policy "anyone can submit" on responses for insert with check (true);
create policy "anyone can read"   on responses for select using (true);
-- no update/delete policies => participants cannot tamper with data

do $$ begin
  alter publication supabase_realtime add table responses;
exception when duplicate_object then null; end $$;

-- Newer Supabase projects do NOT auto-grant table access to the API roles.
-- Without these two lines every request fails with "permission denied for table responses".
grant usage on schema public to anon;
grant select, insert on public.responses to anon;

-- ===== Admin settings (re-run this whole file safely; it is idempotent) =====
create table if not exists survey_settings (
  survey_id  text primary key,
  is_open    boolean not null default true,
  admin_pass text not null default 'admin123'   -- CHANGE: must match ADMIN_PASSCODE in config.js
);
alter table survey_settings enable row level security;   -- no policies => anon can't read the passcode
insert into survey_settings (survey_id) values ('event1') on conflict do nothing;

create or replace function survey_is_open(p_survey text) returns boolean
language sql security definer set search_path = public stable as
$$ select coalesce((select is_open from survey_settings where survey_id = p_survey), true) $$;

create or replace function admin_ok(p_pass text, p_survey text) returns boolean
language sql security definer set search_path = public stable as
$$ select p_pass = coalesce((select admin_pass from survey_settings where survey_id = p_survey), 'admin123') $$;

-- block new answers while the survey is closed
drop policy if exists "anyone can submit" on responses;
create policy "anyone can submit" on responses for insert with check (survey_is_open(survey_id));

create or replace function admin_clear(p_pass text, p_survey text, p_question int default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not admin_ok(p_pass, p_survey) then raise exception 'bad passcode'; end if;
  delete from responses where survey_id = p_survey and (p_question is null or question_id = p_question);
  get diagnostics n = row_count; return n;
end $$;

create or replace function admin_set_open(p_pass text, p_survey text, p_open boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not admin_ok(p_pass, p_survey) then raise exception 'bad passcode'; end if;
  insert into survey_settings (survey_id, is_open) values (p_survey, p_open)
    on conflict (survey_id) do update set is_open = excluded.is_open;
end $$;

grant execute on function survey_is_open(text), admin_ok(text,text), admin_clear(text,text,int), admin_set_open(text,text,boolean) to anon;
