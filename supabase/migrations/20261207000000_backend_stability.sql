create or replace function public.list_user_tracks()
returns jsonb
language sql
stable
security definer
set search_path=pg_catalog, public
as $$
  select coalesce(jsonb_agg(
    public.get_track_payload(t.id)
    order by t.updated_at desc
  ), '[]'::jsonb)
  from public.tracks t
  where t.owner_id=auth.uid();
$$;

create or replace view public.track_progress as
select
  t.owner_id,
  t.id as track_id,
  count(distinct tm.id)::integer as module_count,
  count(distinct tt.id)::integer as task_count,
  count(distinct tt.id) filter (where coalesce(tp.done,false))::integer as completed_task_count,
  count(distinct tc.id)::integer as challenge_count,
  count(distinct tc.id) filter (where coalesce(cp.done,false))::integer as completed_challenge_count
from public.tracks t
left join public.track_modules tm on tm.track_id=t.id
left join public.track_tasks tt on tt.module_id=tm.id
left join public.track_task_progress tp on tp.task_id=tt.id and tp.user_id=t.owner_id
left join public.track_challenges tc on tc.track_id=t.id
left join public.track_challenge_progress cp on cp.challenge_id=tc.id and cp.user_id=t.owner_id
group by t.owner_id,t.id;

alter view public.track_progress set (security_invoker=true);
grant select on public.track_progress to authenticated;

revoke all on function public.list_user_tracks() from public, anon;
grant execute on function public.list_user_tracks() to authenticated;

create or replace function public.save_track_payload(p_track jsonb)
returns uuid
language plpgsql
security definer
set search_path=pg_catalog, public
as $$
declare
  v_user uuid := auth.uid();
  v_track_id uuid;
  v_module_id uuid;
  v_topic_id uuid;
  v_question_id uuid;
  v_task_id uuid;
  v_challenge_id uuid;
  v_module_ids uuid[] := '{}';
  v_topic_ids uuid[];
  v_question_ids uuid[];
  v_task_ids uuid[];
  v_challenge_ids uuid[] := '{}';
  m jsonb;
  topic text;
  question text;
  task jsonb;
  challenge jsonb;
  module_position integer;
  topic_position integer;
  question_position integer;
  task_position integer;
  challenge_position integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_track) <> 'object' then raise exception 'Track payload must be an object'; end if;
  if char_length(coalesce(p_track->>'title','')) not between 1 and 80 then
    raise exception 'Track title must contain 1 to 80 characters';
  end if;

  if coalesce(p_track->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     and exists(select 1 from public.tracks where id=(p_track->>'id')::uuid and owner_id=v_user) then
    v_track_id := (p_track->>'id')::uuid;
  else
    v_track_id := gen_random_uuid();
  end if;

  insert into public.tracks(id, owner_id, title, subtitle, description)
  values(v_track_id, v_user, p_track->>'title',
         coalesce(p_track->>'subtitle',''), coalesce(p_track->>'description',''))
  on conflict(id) do update set
    title=excluded.title,
    subtitle=excluded.subtitle,
    description=excluded.description;

  module_position := 0;
  for m in
    select * from jsonb_array_elements(
      case when jsonb_typeof(p_track->'modules')='array' then p_track->'modules' else '[]'::jsonb end
    )
  loop
    if char_length(coalesce(m->>'title','')) not between 1 and 160 then
      raise exception 'Module title must contain 1 to 160 characters';
    end if;

    if coalesce(m->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       and exists(select 1 from public.track_modules mm where mm.id=(m->>'id')::uuid and mm.track_id=v_track_id) then
      v_module_id := (m->>'id')::uuid;
    else
      v_module_id := gen_random_uuid();
    end if;

    v_module_ids := array_append(v_module_ids, v_module_id);
    insert into public.track_modules(id,track_id,title,position)
    values(v_module_id,v_track_id,m->>'title',module_position)
    on conflict(id) do update set title=excluded.title,position=excluded.position;

    v_topic_ids := '{}';
    topic_position := 0;
    for topic in
      select value from jsonb_array_elements_text(
        case when jsonb_typeof(m->'topics')='array' then m->'topics' else '[]'::jsonb end
      )
    loop
      if char_length(topic) between 1 and 500 then
        select id into v_topic_id
        from public.track_topics
        where module_id=v_module_id and position=topic_position;
        if v_topic_id is null then v_topic_id := gen_random_uuid(); end if;
        insert into public.track_topics(id,module_id,title,position)
        values(v_topic_id,v_module_id,topic,topic_position)
        on conflict(module_id,position) do update set title=excluded.title;
        select id into v_topic_id
        from public.track_topics
        where module_id=v_module_id and position=topic_position;
        v_topic_ids := array_append(v_topic_ids,v_topic_id);
      end if;
      topic_position := topic_position + 1;
    end loop;
    delete from public.track_topics
    where module_id=v_module_id
      and not (id=any(v_topic_ids));

    v_question_ids := '{}';
    question_position := 0;
    for question in
      select value from jsonb_array_elements_text(
        case when jsonb_typeof(m->'questions')='array' then m->'questions' else '[]'::jsonb end
      )
    loop
      if char_length(question) between 1 and 1000 then
        select id into v_question_id
        from public.track_questions
        where module_id=v_module_id and position=question_position;
        if v_question_id is null then v_question_id := gen_random_uuid(); end if;
        insert into public.track_questions(id,module_id,title,position)
        values(v_question_id,v_module_id,question,question_position)
        on conflict(module_id,position) do update set title=excluded.title;
        select id into v_question_id
        from public.track_questions
        where module_id=v_module_id and position=question_position;
        v_question_ids := array_append(v_question_ids,v_question_id);
      end if;
      question_position := question_position + 1;
    end loop;
    delete from public.track_questions
    where module_id=v_module_id
      and not (id=any(v_question_ids));

    v_task_ids := '{}';
    task_position := 0;
    for task in
      select * from jsonb_array_elements(
        case when jsonb_typeof(m->'tasks')='array' then m->'tasks' else '[]'::jsonb end
      )
    loop
      if char_length(coalesce(task->>'title','')) not between 1 and 300 then
        raise exception 'Task title must contain 1 to 300 characters';
      end if;

      if coalesce(task->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
         and exists(select 1 from public.track_tasks tt where tt.id=(task->>'id')::uuid and tt.module_id=v_module_id) then
        v_task_id := (task->>'id')::uuid;
      else
        v_task_id := gen_random_uuid();
      end if;

      insert into public.track_tasks(id,module_id,title,position)
      values(v_task_id,v_module_id,task->>'title',task_position)
      on conflict(id) do update set title=excluded.title,position=excluded.position;
      v_task_ids := array_append(v_task_ids,v_task_id);

      insert into public.track_task_progress(user_id,task_id,done,done_at,updated_at)
      values(v_user,v_task_id,coalesce((task->>'done')::boolean,false),
             case when coalesce((task->>'done')::boolean,false) then now() else null end,now())
      on conflict(user_id,task_id) do update set
        done=excluded.done,
        done_at=case when excluded.done then coalesce(public.track_task_progress.done_at,now()) else null end,
        updated_at=now();
      task_position := task_position + 1;
    end loop;
    delete from public.track_tasks
    where module_id=v_module_id
      and not (id=any(v_task_ids));

    module_position := module_position + 1;
  end loop;
  delete from public.track_modules
  where track_id=v_track_id
    and not (id=any(v_module_ids));

  v_challenge_ids := '{}';
  challenge_position := 0;
  for challenge in
    select * from jsonb_array_elements(
      case when jsonb_typeof(p_track->'challenges')='array' then p_track->'challenges' else '[]'::jsonb end
    )
  loop
    if char_length(coalesce(challenge->>'title','')) not between 1 and 300 then
      raise exception 'Challenge title must contain 1 to 300 characters';
    end if;

    if coalesce(challenge->>'id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       and exists(select 1 from public.track_challenges cc where cc.id=(challenge->>'id')::uuid and cc.track_id=v_track_id) then
      v_challenge_id := (challenge->>'id')::uuid;
    else
      v_challenge_id := gen_random_uuid();
    end if;

    insert into public.track_challenges(id,track_id,title,type,position)
    values(v_challenge_id,v_track_id,challenge->>'title',coalesce(challenge->>'type','Challenge'),challenge_position)
    on conflict(id) do update set
      title=excluded.title,type=excluded.type,position=excluded.position;
    v_challenge_ids := array_append(v_challenge_ids,v_challenge_id);

    insert into public.track_challenge_progress(user_id,challenge_id,done,done_at,updated_at)
    values(v_user,v_challenge_id,coalesce((challenge->>'done')::boolean,false),
           case when coalesce((challenge->>'done')::boolean,false) then now() else null end,now())
    on conflict(user_id,challenge_id) do update set
      done=excluded.done,
      done_at=case when excluded.done then coalesce(public.track_challenge_progress.done_at,now()) else null end,
      updated_at=now();
    challenge_position := challenge_position + 1;
  end loop;
  delete from public.track_challenges
  where track_id=v_track_id
    and not (id=any(v_challenge_ids));

  update public.tracks set updated_at=now() where id=v_track_id;
  return v_track_id;
end;
$$;

revoke all on function public.save_track_payload(jsonb) from public, anon;
grant execute on function public.save_track_payload(jsonb) to authenticated;
