alter table public.tracks
  add column if not exists rewards jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tracks_rewards_is_array'
      and conrelid = 'public.tracks'::regclass
  ) then
    alter table public.tracks
      add constraint tracks_rewards_is_array check (jsonb_typeof(rewards) = 'array');
  end if;
end;
$$;

do $$
begin
  if to_regprocedure('public.save_track_payload_without_rewards(jsonb)') is null then
    execute 'alter function public.save_track_payload(jsonb) rename to save_track_payload_without_rewards';
  end if;
end;
$$;

revoke all on function public.save_track_payload_without_rewards(jsonb) from public, anon, authenticated;

create or replace function public.save_track_payload(p_track jsonb)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_track_id uuid;
begin
  v_track_id := public.save_track_payload_without_rewards(p_track);

  update public.tracks
  set rewards = case
    when jsonb_typeof(p_track->'rewards') = 'array' then p_track->'rewards'
    else '[]'::jsonb
  end
  where id = v_track_id and owner_id = auth.uid();

  if not found then raise exception 'Track could not be saved'; end if;
  return v_track_id;
end;
$$;

revoke all on function public.save_track_payload(jsonb) from public, anon;
grant execute on function public.save_track_payload(jsonb) to authenticated;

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
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'topics', coalesce((
          select jsonb_agg(to_jsonb(topic.title) order by topic.position)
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
            'done', coalesce((
              select tp.done
              from public.track_task_progress tp
              where tp.task_id = task.id and tp.user_id = auth.uid()
            ), false),
            'type', null
          ) order by task.position)
          from public.track_tasks task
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
        'done', coalesce((
          select cp.done
          from public.track_challenge_progress cp
          where cp.challenge_id = c.id and cp.user_id = auth.uid()
        ), false),
        'type', c.type
      ) order by c.position)
      from public.track_challenges c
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