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
      for v_topic in
        select * from jsonb_array_elements(coalesce(v_payload->'topics', '[]'::jsonb))
      loop
        select t.id into v_topic_id
        from public.track_topics t
        where t.module_id = v_module_id
        order by t.position
        offset v_topic_index limit 1;
        if v_topic_id is not null then
          update public.track_topics
          set description = nullif(v_topic->>'description', ''),
              estimated_minutes = nullif(v_topic->>'estimatedMinutes', '')::integer,
              resources = coalesce(v_topic->'resources', '[]'::jsonb),
              exercises = coalesce(v_topic->'exercises', '[]'::jsonb),
              completion_criteria = coalesce(v_topic->'completionCriteria', '[]'::jsonb),
              notes = nullif(v_topic->>'notes', '')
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

notify pgrst, 'reload schema';
