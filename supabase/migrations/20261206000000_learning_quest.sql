create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  username text not null check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_path text,
  theme text not null default 'dark' check (theme in ('light', 'dark')),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_username_ci_unique on public.profiles (lower(username));

create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_track_id uuid references public.tracks(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  subtitle text not null default '' check (char_length(subtitle) <= 140),
  description text not null default '' check (char_length(description) <= 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.track_modules (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (track_id, position)
);

create table public.track_topics (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.track_modules(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  position integer not null default 0 check (position >= 0),
  unique (module_id, position)
);

create table public.track_questions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.track_modules(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 1000),
  position integer not null default 0 check (position >= 0),
  unique (module_id, position)
);

create table public.track_tasks (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.track_modules(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  unique (module_id, position)
);

create table public.track_challenges (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  type text not null default 'Challenge' check (char_length(type) <= 80),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  unique (track_id, position)
);

create table public.track_task_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.track_tasks(id) on delete cascade,
  done boolean not null default false,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

create table public.track_challenge_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.track_challenges(id) on delete cascade,
  done boolean not null default false,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, challenge_id)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  module_id uuid references public.track_modules(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  created_at timestamptz not null default now()
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  kind text not null check (kind in ('task_completed','challenge_completed','study_session')),
  xp_delta integer not null check (xp_delta >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.track_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now()
);

create index track_modules_track_position_idx on public.track_modules(track_id, position);
create index track_tasks_module_position_idx on public.track_tasks(module_id, position);
create index track_challenges_track_position_idx on public.track_challenges(track_id, position);
create index task_progress_user_done_idx on public.track_task_progress(user_id, done);
create index challenge_progress_user_done_idx on public.track_challenge_progress(user_id, done);
create index activity_events_user_created_idx on public.activity_events(user_id, created_at desc);
create index study_sessions_user_started_idx on public.study_sessions(user_id, started_at desc);
create index track_shares_owner_created_idx on public.track_shares(owner_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create trigger tracks_set_updated_at before update on public.tracks
for each row execute function public.set_updated_at();

create trigger track_modules_set_updated_at before update on public.track_modules
for each row execute function public.set_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
  requested_name text := new.raw_user_meta_data ->> 'display_name';
begin
  if requested_username is null or requested_username !~ '^[a-zA-Z0-9_]{3,24}$' then
    raise exception 'Choose a username between 3 and 24 characters using letters, numbers, and underscores.';
  end if;
  insert into public.profiles(id, email, username, display_name)
  values (new.id, coalesce(new.email, ''), lower(requested_username),
          coalesce(nullif(trim(requested_name), ''), 'Learner'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create or replace function public.award_progress_xp()
returns trigger language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  kind_name text;
  track_uuid uuid;
  delta integer;
  item_id text;
begin
  if tg_op = 'INSERT' and coalesce(new.done, false) = false then return new; end if;
  if tg_op = 'UPDATE' and new.done = old.done then return new; end if;
  if coalesce(new.done, false) = false then return new; end if;

  if tg_table_name = 'track_task_progress' then
    kind_name := 'task_completed';
    delta := 10;
    item_id := new.task_id::text;
    select tm.track_id into track_uuid
    from public.track_tasks tt
    join public.track_modules tm on tm.id = tt.module_id
    where tt.id = new.task_id;
  else
    kind_name := 'challenge_completed';
    delta := 25;
    item_id := new.challenge_id::text;
    select track_id into track_uuid
    from public.track_challenges
    where id = new.challenge_id;
  end if;

  update public.profiles set xp = xp + delta where id = new.user_id;
  insert into public.activity_events(user_id, track_id, kind, xp_delta, metadata)
  values (new.user_id, track_uuid, kind_name, delta,
          jsonb_build_object(case when tg_table_name = 'track_task_progress' then 'task_id' else 'challenge_id' end, item_id));
  return new;
end;
$$;

create trigger task_progress_award_xp after insert or update on public.track_task_progress
for each row execute function public.award_progress_xp();

create trigger challenge_progress_award_xp after insert or update on public.track_challenge_progress
for each row execute function public.award_progress_xp();

alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.track_modules enable row level security;
alter table public.track_topics enable row level security;
alter table public.track_questions enable row level security;
alter table public.track_tasks enable row level security;
alter table public.track_challenges enable row level security;
alter table public.track_task_progress enable row level security;
alter table public.track_challenge_progress enable row level security;
alter table public.study_sessions enable row level security;
alter table public.activity_events enable row level security;
alter table public.track_shares enable row level security;

grant select on public.profiles to authenticated;
grant update(username, display_name, avatar_path, theme) on public.profiles to authenticated;
grant select, insert, update, delete on public.tracks to authenticated;
grant select, insert, update, delete on public.track_modules to authenticated;
grant select, insert, update, delete on public.track_topics to authenticated;
grant select, insert, update, delete on public.track_questions to authenticated;
grant select, insert, update, delete on public.track_tasks to authenticated;
grant select, insert, update, delete on public.track_challenges to authenticated;
grant select, insert, update, delete on public.track_task_progress to authenticated;
grant select, insert, update, delete on public.track_challenge_progress to authenticated;
grant select, insert, update on public.study_sessions to authenticated;
grant select on public.activity_events to authenticated;
grant select, insert, delete on public.track_shares to authenticated;

create policy "Profiles are private to owner" on public.profiles
for select to authenticated using ((select auth.uid()) = id);
create policy "Owners update profile" on public.profiles
for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Owners manage tracks" on public.tracks
for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owners manage modules" on public.track_modules
for all to authenticated using (exists (select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())))
with check (exists (select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())));

create policy "Owners manage topics" on public.track_topics
for all to authenticated using (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())))
with check (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())));

create policy "Owners manage questions" on public.track_questions
for all to authenticated using (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())))
with check (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())));

create policy "Owners manage tasks" on public.track_tasks
for all to authenticated using (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())))
with check (exists (select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=module_id and t.owner_id=(select auth.uid())));

create policy "Owners manage challenges" on public.track_challenges
for all to authenticated using (exists (select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())))
with check (exists (select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())));

create policy "Users manage own task progress" on public.track_task_progress
for all to authenticated
using ((select auth.uid())=user_id)
with check ((select auth.uid())=user_id and exists (
  select 1 from public.track_tasks tt
  join public.track_modules tm on tm.id=tt.module_id
  join public.tracks t on t.id=tm.track_id
  where tt.id=task_id and t.owner_id=(select auth.uid())
));

create policy "Users manage own challenge progress" on public.track_challenge_progress
for all to authenticated
using ((select auth.uid())=user_id)
with check ((select auth.uid())=user_id and exists (
  select 1 from public.track_challenges c
  join public.tracks t on t.id=c.track_id
  where c.id=challenge_id and t.owner_id=(select auth.uid())
));

create policy "Users manage own study sessions" on public.study_sessions
for all to authenticated
using ((select auth.uid())=user_id)
with check ((select auth.uid())=user_id and
  exists (select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())));

create policy "Users read own activity" on public.activity_events
for select to authenticated using ((select auth.uid())=user_id);

create policy "Owners manage shares" on public.track_shares
for all to authenticated
using ((select auth.uid())=owner_id)
with check ((select auth.uid())=owner_id and exists (
  select 1 from public.tracks t where t.id=track_id and t.owner_id=(select auth.uid())
));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy "Avatars public read" on storage.objects
for select to anon, authenticated using (bucket_id='avatars');

create policy "Users upload own avatar" on storage.objects
for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy "Users update own avatar" on storage.objects
for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

create policy "Users delete own avatar" on storage.objects
for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

create or replace function public.get_track_payload(p_track_id uuid)
returns jsonb language sql
stable security definer
set search_path=pg_catalog, public
as $$
  select jsonb_build_object(
    'id', t.id,
    'title', t.title,
    'subtitle', t.subtitle,
    'description', t.description,
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'topics', coalesce((select jsonb_agg(to_jsonb(topic.title) order by topic.position) from public.track_topics topic where topic.module_id=m.id), '[]'::jsonb),
        'questions', coalesce((select jsonb_agg(to_jsonb(question.title) order by question.position) from public.track_questions question where question.module_id=m.id), '[]'::jsonb),
        'tasks', coalesce((select jsonb_agg(jsonb_build_object(
          'id', task.id,
          'title', task.title,
          'done', coalesce((select tp.done from public.track_task_progress tp where tp.task_id=task.id and tp.user_id=auth.uid()), false),
          'type', null
        ) order by task.position) from public.track_tasks task where task.module_id=m.id), '[]'::jsonb)
      ) order by m.position)
      from public.track_modules m where m.track_id=t.id
    ), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', c.title,
        'done', coalesce((select cp.done from public.track_challenge_progress cp where cp.challenge_id=c.id and cp.user_id=auth.uid()), false),
        'type', c.type
      ) order by c.position)
      from public.track_challenges c where c.track_id=t.id
    ), '[]'::jsonb),
    'rewards', '[]'::jsonb,
    'shares', '[]'::jsonb
  )
  from public.tracks t
  where t.id=p_track_id and t.owner_id=auth.uid();
$$;

create or replace function public.save_track_payload(p_track jsonb)
returns uuid language plpgsql
security definer
set search_path=pg_catalog, public
as $$
declare
  v_user uuid := auth.uid();
  v_track_id uuid;
  v_module_id uuid;
  v_topic_ids uuid[] := '{}';
  v_question_ids uuid[] := '{}';
  v_task_ids uuid[] := '{}';
  v_challenge_ids uuid[] := '{}';
  v_module_ids uuid[] := '{}';
  v_topic_id uuid;
  v_question_id uuid;
  v_task_id uuid;
  v_challenge_id uuid;
  m jsonb;
  topic text;
  question text;
  task jsonb;
  challenge jsonb;
  i integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_track) <> 'object' then raise exception 'Track payload must be an object'; end if;
  if char_length(coalesce(p_track->>'title','')) between 1 and 80 then
  else raise exception 'Track title must contain 1 to 80 characters'; end if;

  if (p_track->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     and exists(select 1 from public.tracks where id=(p_track->>'id')::uuid and owner_id=v_user) then
    v_track_id := (p_track->>'id')::uuid;
  else
    v_track_id := gen_random_uuid();
  end if;

  insert into public.tracks(id, owner_id, title, subtitle, description)
  values(v_track_id, v_user, p_track->>'title', coalesce(p_track->>'subtitle',''), coalesce(p_track->>'description',''))
  on conflict(id) do update set title=excluded.title, subtitle=excluded.subtitle, description=excluded.description;

  i := 0;
  for m in select * from jsonb_array_elements(case when jsonb_typeof(p_track->'modules')='array' then p_track->'modules' else '[]'::jsonb end) loop
    if char_length(coalesce(m->>'title','')) between 1 and 160 then
    else raise exception 'Module title must contain 1 to 160 characters'; end if;
    if (m->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       and exists(select 1 from public.track_modules mm where mm.id=(m->>'id')::uuid and mm.track_id=v_track_id) then
      v_module_id := (m->>'id')::uuid;
    else
      v_module_id := gen_random_uuid();
    end if;
    v_module_ids := array_append(v_module_ids, v_module_id);
    insert into public.track_modules(id, track_id, title, position)
    values(v_module_id, v_track_id, m->>'title', i)
    on conflict(id) do update set title=excluded.title, position=excluded.position;

    v_topic_ids := '{}';
    i := 0;
    for topic in select value from jsonb_array_elements_text(case when jsonb_typeof(m->'topics')='array' then m->'topics' else '[]'::jsonb end) loop
      if char_length(topic) between 1 and 500 then
        v_topic_id := gen_random_uuid();
        insert into public.track_topics(id,module_id,title,position)
        values(v_topic_id,v_module_id,topic,i)
        on conflict(module_id,position) do update set title=excluded.title;
        select id into v_topic_id from public.track_topics where module_id=v_module_id and position=i;
        v_topic_ids := array_append(v_topic_ids, v_topic_id);
      end if;
      i := i + 1;
    end loop;
    delete from public.track_topics where module_id=v_module_id and not (id=any(v_topic_ids));

    v_question_ids := '{}';
    i := 0;
    for question in select value from jsonb_array_elements_text(case when jsonb_typeof(m->'questions')='array' then m->'questions' else '[]'::jsonb end) loop
      if char_length(question) between 1 and 1000 then
        v_question_id := gen_random_uuid();
        insert into public.track_questions(id,module_id,title,position)
        values(v_question_id,v_module_id,question,i)
        on conflict(module_id,position) do update set title=excluded.title;
        select id into v_question_id from public.track_questions where module_id=v_module_id and position=i;
        v_question_ids := array_append(v_question_ids, v_question_id);
      end if;
      i := i + 1;
    end loop;
    delete from public.track_questions where module_id=v_module_id and not (id=any(v_question_ids));

    v_task_ids := '{}';
    i := 0;
    for task in select * from jsonb_array_elements(case when jsonb_typeof(m->'tasks')='array' then m->'tasks' else '[]'::jsonb end) loop
      if char_length(coalesce(task->>'title','')) between 1 and 300 then
      else raise exception 'Task title must contain 1 to 300 characters'; end if;
      if (task->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
         and exists(select 1 from public.track_tasks tt where tt.id=(task->>'id')::uuid and tt.module_id=v_module_id) then
        v_task_id := (task->>'id')::uuid;
      else
        v_task_id := gen_random_uuid();
      end if;
      insert into public.track_tasks(id,module_id,title,position)
      values(v_task_id,v_module_id,task->>'title',i)
      on conflict(id) do update set title=excluded.title,position=excluded.position;
      v_task_ids := array_append(v_task_ids,v_task_id);
      insert into public.track_task_progress(user_id,task_id,done,done_at,updated_at)
      values(v_user,v_task_id,coalesce((task->>'done')::boolean,false),
             case when coalesce((task->>'done')::boolean,false) then now() else null end, now())
      on conflict(user_id,task_id) do update set done=excluded.done,
        done_at=case when excluded.done then coalesce(public.track_task_progress.done_at,now()) else null end,
        updated_at=now();
      i := i + 1;
    end loop;
    delete from public.track_tasks where module_id=v_module_id and not (id=any(v_task_ids));
    i := i + 1;
  end loop;
  delete from public.track_modules where track_id=v_track_id and not (id=any(v_module_ids));

  v_challenge_ids := '{}';
  i := 0;
  for challenge in select * from jsonb_array_elements(case when jsonb_typeof(p_track->'challenges')='array' then p_track->'challenges' else '[]'::jsonb end) loop
    if char_length(coalesce(challenge->>'title','')) between 1 and 300 then
    else raise exception 'Challenge title must contain 1 to 300 characters'; end if;
    if (challenge->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       and exists(select 1 from public.track_challenges cc where cc.id=(challenge->>'id')::uuid and cc.track_id=v_track_id) then
      v_challenge_id := (challenge->>'id')::uuid;
    else
      v_challenge_id := gen_random_uuid();
    end if;
    insert into public.track_challenges(id,track_id,title,type,position)
    values(v_challenge_id,v_track_id,challenge->>'title',coalesce(challenge->>'type','Challenge'),i)
    on conflict(id) do update set title=excluded.title,type=excluded.type,position=excluded.position;
    v_challenge_ids := array_append(v_challenge_ids,v_challenge_id);
    insert into public.track_challenge_progress(user_id,challenge_id,done,done_at,updated_at)
    values(v_user,v_challenge_id,coalesce((challenge->>'done')::boolean,false),
           case when coalesce((challenge->>'done')::boolean,false) then now() else null end,now())
    on conflict(user_id,challenge_id) do update set done=excluded.done,
      done_at=case when excluded.done then coalesce(public.track_challenge_progress.done_at,now()) else null end,
      updated_at=now();
    i := i + 1;
  end loop;
  delete from public.track_challenges where track_id=v_track_id and not (id=any(v_challenge_ids));

  update public.tracks set updated_at=now() where id=v_track_id;
  return v_track_id;
end;
$$;

create or replace function public.delete_track(p_track_id uuid)
returns boolean language plpgsql
security definer set search_path=pg_catalog, public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.tracks where id=p_track_id and owner_id=auth.uid();
  return found;
end;
$$;

create or replace function public.set_task_done(p_task_id uuid, p_done boolean)
returns boolean language plpgsql
security definer set search_path=pg_catalog, public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.track_tasks tt join public.track_modules tm on tm.id=tt.module_id join public.tracks t on t.id=tm.track_id where tt.id=p_task_id and t.owner_id=auth.uid()) then
    raise exception 'Task not found';
  end if;
  insert into public.track_task_progress(user_id,task_id,done,done_at,updated_at)
  values(auth.uid(),p_task_id,p_done,case when p_done then now() else null end,now())
  on conflict(user_id,task_id) do update set done=excluded.done,
    done_at=case when excluded.done then coalesce(public.track_task_progress.done_at,now()) else null end,
    updated_at=now();
  return p_done;
end;
$$;

create or replace function public.set_challenge_done(p_challenge_id uuid, p_done boolean)
returns boolean language plpgsql
security definer set search_path=pg_catalog, public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.track_challenges c join public.tracks t on t.id=c.track_id where c.id=p_challenge_id and t.owner_id=auth.uid()) then
    raise exception 'Challenge not found';
  end if;
  insert into public.track_challenge_progress(user_id,challenge_id,done,done_at,updated_at)
  values(auth.uid(),p_challenge_id,p_done,case when p_done then now() else null end,now())
  on conflict(user_id,challenge_id) do update set done=excluded.done,
    done_at=case when excluded.done then coalesce(public.track_challenge_progress.done_at,now()) else null end,
    updated_at=now();
  return p_done;
end;
$$;

create or replace function public.create_track_share(p_track_id uuid)
returns uuid language plpgsql
security definer set search_path=pg_catalog, public
as $$
declare
  v_token uuid := gen_random_uuid();
  v_profile record;
  v_snapshot jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.tracks t where t.id=p_track_id and t.owner_id=auth.uid()) then
    raise exception 'Track not found';
  end if;

  select display_name,username,avatar_path into v_profile
  from public.profiles where id=auth.uid();

  v_snapshot := jsonb_build_object(
    'version',1,
    'title',(select title from public.tracks where id=p_track_id),
    'subtitle',(select subtitle from public.tracks where id=p_track_id),
    'description',(select description from public.tracks where id=p_track_id),
    'owner',v_profile.display_name,
    'username',v_profile.username,
    'avatarPath',v_profile.avatar_path,
    'createdAt',now()
  );
  v_snapshot := v_snapshot || jsonb_build_object(
    'modules',(select coalesce(jsonb_agg(jsonb_build_object(
      'title',m.title,
      'topics',coalesce((select jsonb_agg(topic.title order by topic.position) from public.track_topics topic where topic.module_id=m.id),'[]'::jsonb),
      'questions',coalesce((select jsonb_agg(question.title order by question.position) from public.track_questions question where question.module_id=m.id),'[]'::jsonb),
      'tasks',coalesce((select jsonb_agg(jsonb_build_object('title',task.title,'done',coalesce(tp.done,false)) order by task.position)
                        from public.track_tasks task
                        left join public.track_task_progress tp on tp.task_id=task.id and tp.user_id=auth.uid()
                        where task.module_id=m.id),'[]'::jsonb)
    ) order by m.position), '[]'::jsonb)
    from public.track_modules m where m.track_id=p_track_id),
    'challenges',(select coalesce(jsonb_agg(jsonb_build_object('title',c.title,'done',coalesce(cp.done,false),'type',c.type) order by c.position),'[]'::jsonb)
                  from public.track_challenges c
                  left join public.track_challenge_progress cp on cp.challenge_id=c.id and cp.user_id=auth.uid()
                  where c.track_id=p_track_id)
  );

  insert into public.track_shares(owner_id,track_id,token,snapshot)
  values(auth.uid(),p_track_id,v_token,v_snapshot);
  return v_token;
end;
$$;

create or replace function public.get_public_share(p_token text)
returns jsonb language sql stable security definer
set search_path=pg_catalog, public
as $$
  select snapshot from public.track_shares
  where token::text=p_token limit 1
$$;

create or replace function public.copy_track(p_track_id uuid)
returns uuid language plpgsql security definer
set search_path=pg_catalog, public
as $$
declare
  v_payload jsonb;
  v_copy_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_payload := public.get_track_payload(p_track_id);
  if v_payload is null then raise exception 'Track not found'; end if;
  v_payload := v_payload - 'id' - 'shares';
  v_copy_id := public.save_track_payload(v_payload);
  update public.tracks set source_track_id=p_track_id where id=v_copy_id;
  return v_copy_id;
end;
$$;

create or replace function public.start_study_session(p_track_id uuid, p_module_id uuid default null)
returns uuid language plpgsql security definer
set search_path=pg_catalog, public
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.tracks where id=p_track_id and owner_id=auth.uid()) then raise exception 'Track not found'; end if;
  if p_module_id is not null and not exists(select 1 from public.track_modules m join public.tracks t on t.id=m.track_id where m.id=p_module_id and t.owner_id=auth.uid()) then
    raise exception 'Module not found';
  end if;
  insert into public.study_sessions(user_id,track_id,module_id) values(auth.uid(),p_track_id,p_module_id) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.end_study_session(p_session_id uuid)
returns boolean language plpgsql security definer
set search_path=pg_catalog, public
as $$
declare
  v_session record;
  v_duration integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_session from public.study_sessions where id=p_session_id and user_id=auth.uid();
  if not found or v_session.ended_at is not null then raise exception 'Study session not found or already ended'; end if;
  v_duration := greatest(0, floor(extract(epoch from (now()-v_session.started_at)))::integer);
  update public.study_sessions set ended_at=now(),duration_seconds=v_duration where id=p_session_id;
  update public.profiles set xp=xp+50 where id=auth.uid();
  insert into public.activity_events(user_id,track_id,kind,xp_delta,metadata)
  values(auth.uid(),v_session.track_id,'study_session',50,jsonb_build_object('duration_seconds',v_duration,'session_id',p_session_id));
  return true;
end;
$$;

create or replace function public.get_dashboard_stats()
returns jsonb language sql stable security definer
set search_path=pg_catalog, public
as $$
  with dates as (
    select distinct created_at::date as activity_date
    from public.activity_events
    where user_id=auth.uid()
    order by activity_date desc
  ),
  streak as (
    select coalesce(count(*),0)::integer as current_streak
    from (
      select activity_date,
             activity_date - (row_number() over (order by activity_date desc))::integer as grp
      from dates
    ) s
    group by grp
    order by grp desc
    limit 1
  ),
  totals as (
    select
      (select count(*) from public.tracks where owner_id=auth.uid())::integer as tracks,
      (select count(*) from public.track_modules m join public.tracks t on t.id=m.track_id where t.owner_id=auth.uid())::integer as modules,
      (select count(*) from public.track_tasks tt join public.track_modules m on m.id=tt.module_id join public.tracks t on t.id=m.track_id where t.owner_id=auth.uid())::integer as tasks,
      (select count(*) from public.track_task_progress tp join public.track_tasks tt on tt.id=tp.task_id join public.track_modules m on m.id=tt.module_id join public.tracks t on t.id=m.track_id where tp.user_id=auth.uid() and tp.done and t.owner_id=auth.uid())::integer as tasks_done,
      (select count(*) from public.track_challenges c join public.tracks t on t.id=c.track_id where t.owner_id=auth.uid())::integer as challenges,
      (select count(*) from public.track_challenge_progress cp join public.track_challenges c on c.id=cp.challenge_id join public.tracks t on t.id=c.track_id where cp.user_id=auth.uid() and cp.done and t.owner_id=auth.uid())::integer as challenges_done
  )
  select jsonb_build_object(
    'xp',(select xp from public.profiles where id=auth.uid()),
    'level',coalesce((select 1+floor(sqrt(xp/50.0))::integer from public.profiles where id=auth.uid()),1),
    'streak',coalesce((select current_streak from streak),0),
    'tracks',(select tracks from totals),
    'modules',(select modules from totals),
    'tasks',(select tasks from totals),
    'tasksDone',(select tasks_done from totals),
    'challenges',(select challenges from totals),
    'challengesDone',(select challenges_done from totals)
  )
$$;

revoke all on function public.save_track_payload(jsonb) from public, anon;
revoke all on function public.get_track_payload(uuid) from public, anon;
revoke all on function public.delete_track(uuid) from public, anon;
revoke all on function public.set_task_done(uuid,boolean) from public, anon;
revoke all on function public.set_challenge_done(uuid,boolean) from public, anon;
revoke all on function public.create_track_share(uuid) from public, anon;
revoke all on function public.copy_track(uuid) from public, anon;
revoke all on function public.start_study_session(uuid,uuid) from public, anon;
revoke all on function public.end_study_session(uuid) from public, anon;
revoke all on function public.get_dashboard_stats() from public, anon;

grant execute on function public.save_track_payload(jsonb) to authenticated;
grant execute on function public.get_track_payload(uuid) to authenticated;
grant execute on function public.delete_track(uuid) to authenticated;
grant execute on function public.set_task_done(uuid,boolean) to authenticated;
grant execute on function public.set_challenge_done(uuid,boolean) to authenticated;
grant execute on function public.create_track_share(uuid) to authenticated;
grant execute on function public.copy_track(uuid) to authenticated;
grant execute on function public.start_study_session(uuid,uuid) to authenticated;
grant execute on function public.end_study_session(uuid) to authenticated;
grant execute on function public.get_dashboard_stats() to authenticated;

revoke all on function public.get_public_share(text) from public, anon;
grant execute on function public.get_public_share(text) to anon, authenticated;
