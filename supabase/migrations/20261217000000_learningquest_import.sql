alter table public.tracks
  add column if not exists learning_goal text,
  add column if not exists current_level text,
  add column if not exists target_outcome text,
  add column if not exists learningquest_created_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tracks_current_level_check'
      and conrelid = 'public.tracks'::regclass
  ) then
    alter table public.tracks
      add constraint tracks_current_level_check
      check (current_level is null or current_level in ('beginner', 'intermediate', 'advanced', 'expert'));
  end if;
end;
$$;

alter table public.track_modules
  add column if not exists description text;

alter table public.track_topics
  add column if not exists description text,
  add column if not exists estimated_minutes integer,
  add column if not exists resources jsonb not null default '[]'::jsonb,
  add column if not exists exercises jsonb not null default '[]'::jsonb,
  add column if not exists completion_criteria jsonb not null default '[]'::jsonb,
  add column if not exists notes text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'track_topics_estimated_minutes_check'
      and conrelid = 'public.track_topics'::regclass
  ) then
    alter table public.track_topics add constraint track_topics_estimated_minutes_check
      check (estimated_minutes is null or estimated_minutes between 1 and 10080);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'track_topics_resources_is_array'
      and conrelid = 'public.track_topics'::regclass
  ) then
    alter table public.track_topics add constraint track_topics_resources_is_array
      check (jsonb_typeof(resources) = 'array');
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'track_topics_exercises_is_array'
      and conrelid = 'public.track_topics'::regclass
  ) then
    alter table public.track_topics add constraint track_topics_exercises_is_array
      check (jsonb_typeof(exercises) = 'array');
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'track_topics_completion_criteria_is_array'
      and conrelid = 'public.track_topics'::regclass
  ) then
    alter table public.track_topics add constraint track_topics_completion_criteria_is_array
      check (jsonb_typeof(completion_criteria) = 'array');
  end if;
end;
$$;

create table if not exists public.track_import_operations (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id text not null,
  track_id uuid not null references public.tracks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, operation_id)
);

alter table public.track_import_operations enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'track_import_operations'
      and policyname = 'Owners read import operations'
  ) then
    create policy "Owners read import operations" on public.track_import_operations
    for select to authenticated using ((select auth.uid()) = owner_id);
  end if;
end;
$$;

revoke all on table public.track_import_operations from anon, authenticated;
grant select on table public.track_import_operations to authenticated;

create or replace function public.import_learningquest_payload(
  p_payload jsonb,
  p_operation_id text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user uuid := auth.uid();
  v_track_id uuid;
  v_module record;
  v_topic jsonb;
  v_module_id uuid;
  v_topic_id uuid;
  v_payload jsonb;
  v_module_index integer;
  v_topic_index integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if coalesce(char_length(p_operation_id), 0) < 1 or char_length(p_operation_id) > 100 then
    raise exception 'Import operation ID is invalid';
  end if;

  select tio.track_id into v_track_id
  from public.track_import_operations tio
  where tio.owner_id = v_user and tio.operation_id = p_operation_id;
  if v_track_id is not null then
    return v_track_id;
  end if;

  if jsonb_typeof(p_payload) <> 'object'
     or p_payload->>'format' <> 'learningquest'
     or p_payload->>'schemaVersion' <> '1.0.0'
     or jsonb_typeof(p_payload->'modules') <> 'array'
     or jsonb_array_length(p_payload->'modules') < 1
     or jsonb_array_length(p_payload->'modules') > 49
  then
    raise exception 'Invalid Learning Quest document';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_payload->'modules') module
    where jsonb_typeof(module->'topics') <> 'array'
       or jsonb_array_length(module->'topics') < 1
       or jsonb_array_length(module->'topics') > 25
  ) then
    raise exception 'A module must contain 1 to 25 topics';
  end if;

  v_payload := p_payload
    - 'format'
    - 'schemaVersion'
    - 'preferences'
    - 'metadata';

  v_payload := jsonb_build_object(
    'title', p_payload->'metadata'->>'title',
    'subtitle', '',
    'description', coalesce(p_payload->'metadata'->>'description', ''),
    'modules', '[]'::jsonb,
    'challenges', '[]'::jsonb,
    'rewards', coalesce(p_payload->'preferences'->'rewards', '[]'::jsonb)
  );

  v_payload := jsonb_set(
    v_payload,
    '{modules}',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', m.value->>'title',
        'topics', coalesce((
          select jsonb_agg(topic.value->>'title' order by topic.ordinality)
          from jsonb_array_elements(coalesce(m.value->'topics', '[]'::jsonb))
            with ordinality as topic(value, ordinality)
        ), '[]'::jsonb),
        'questions', '[]'::jsonb,
        'tasks', '[]'::jsonb
      ) order by m.ordinality)
      from jsonb_array_elements(p_payload->'modules')
        with ordinality as m(value, ordinality)
    ), '[]'::jsonb)
  );

  v_track_id := public.save_track_payload(v_payload);

  update public.tracks
  set learning_goal = nullif(p_payload->'metadata'->>'learningGoal', ''),
      current_level = nullif(p_payload->'metadata'->>'currentLevel', ''),
      target_outcome = nullif(p_payload->'metadata'->>'targetOutcome', ''),
      learningquest_created_at = case
        when p_payload->'metadata'->>'createdAt' is null then null
        else (p_payload->'metadata'->>'createdAt')::timestamptz
      end
  where id = v_track_id and owner_id = v_user;

  v_module_index := 0;
  for v_module in
    select * from jsonb_to_recordset(p_payload->'modules') as x(title text, description text)
  loop
    select m.id into v_module_id
    from public.track_modules m
    where m.track_id = v_track_id
    order by m.position
    offset v_module_index limit 1;
    if v_module_id is not null then
      update public.track_modules
      set description = nullif(v_module.description, '')
      where id = v_module_id;

      select jsonb_array_element(p_payload->'modules', v_module_index) into v_payload;
      v_topic_index := 0;
      for v_topic in select * from jsonb_array_elements(coalesce(v_payload->'topics', '[]'::jsonb)) loop
        select t.id into v_topic_id
        from public.track_topics t
        where t.module_id = v_module_id
        order by t.position
        offset v_topic_index limit 1;
        if v_topic_id is not null then
          update public.track_topics
          set description = nullif(v_topic.value->>'description', ''),
              estimated_minutes = nullif(v_topic.value->>'estimatedMinutes', '')::integer,
              resources = coalesce(v_topic.value->'resources', '[]'::jsonb),
              exercises = coalesce(v_topic.value->'exercises', '[]'::jsonb),
              completion_criteria = coalesce(v_topic.value->'completionCriteria', '[]'::jsonb),
              notes = nullif(v_topic.value->>'notes', '')
          where id = v_topic_id;
        end if;
        v_topic_index := v_topic_index + 1;
      end loop;
    end if;
    v_module_index := v_module_index + 1;
  end loop;

  insert into public.track_import_operations(owner_id, operation_id, track_id)
  values (v_user, p_operation_id, v_track_id);
  return v_track_id;
end;
$$;

revoke all on function public.import_learningquest_payload(jsonb, text) from public, anon;
grant execute on function public.import_learningquest_payload(jsonb, text) to authenticated;

create or replace function public.get_track_payload(p_track_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'id', t.id,
    'title', t.title,
    'subtitle', t.subtitle,
    'description', t.description,
    'learningGoal', t.learning_goal,
    'currentLevel', t.current_level,
    'targetOutcome', t.target_outcome,
    'createdAt', t.learningquest_created_at,
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'description', m.description,
        'topics', coalesce((
          select jsonb_agg(to_jsonb(topic.title) order by topic.position)
          from public.track_topics topic
          where topic.module_id = m.id
        ), '[]'::jsonb),
        'topicDetails', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', topic.id,
            'title', topic.title,
            'description', topic.description,
            'order', topic.position + 1,
            'estimatedMinutes', topic.estimated_minutes,
            'resources', topic.resources,
            'exercises', topic.exercises,
            'completionCriteria', topic.completion_criteria,
            'notes', topic.notes
          ) order by topic.position)
          from public.track_topics topic
          where topic.module_id = m.id
        ), '[]'::jsonb),
        'questions', coalesce((
          select jsonb_agg(to_jsonb(question.title) order by question.position)
          from public.track_questions question
          where question.module_id = m.id
        ), '[]'::jsonb),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', task.id,
            'title', task.title,
            'done', coalesce(tp.done, false),
            'type', null
          ) order by task.position)
          from public.track_tasks task
          left join public.track_task_progress tp
            on tp.task_id = task.id and tp.user_id = auth.uid()
          where task.module_id = m.id
        ), '[]'::jsonb)
      ) order by m.position)
      from public.track_modules m
      where m.track_id = t.id
    ), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', c.title,
        'done', coalesce(cp.done, false),
        'type', c.type
      ) order by c.position)
      from public.track_challenges c
      left join public.track_challenge_progress cp
        on cp.challenge_id = c.id and cp.user_id = auth.uid()
      where c.track_id = t.id
    ), '[]'::jsonb),
    'rewards', coalesce(t.rewards, '[]'::jsonb),
    'shares', '[]'::jsonb
  )
  from public.tracks t
  where t.id = p_track_id and t.owner_id = auth.uid();
$$;

revoke all on function public.get_track_payload(uuid) from public, anon;
grant execute on function public.get_track_payload(uuid) to authenticated;

notify pgrst, 'reload schema';
