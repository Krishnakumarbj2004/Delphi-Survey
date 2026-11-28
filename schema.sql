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

alter publication supabase_realtime add table responses;

-- Newer Supabase projects do NOT auto-grant table access to the API roles.
-- Without these two lines every request fails with "permission denied for table responses".
grant usage on schema public to anon;
grant select, insert on public.responses to anon;
