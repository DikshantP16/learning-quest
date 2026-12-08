create or replace function public.get_public_share(p_token text)
returns jsonb language sql stable security definer
set search_path=pg_catalog, public
as $$
  select jsonb_build_object(
    'version', 1,
    'title', t.title,
    'subtitle', t.subtitle,
    'description', t.description,
    'owner', p.display_name,
    'username', p.username,
    'avatarPath', p.avatar_path,
    'createdAt', s.snapshot->'createdAt',
    'modules', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title', m.title,
        'topics', coalesce((
          select jsonb_agg(topic.title order by topic.position)
          from public.track_topics topic
          where topic.module_id = m.id
        ), '[]'::jsonb),
        'questions', coalesce((
          select jsonb_agg(question.title order by question.position)
          from public.track_questions question
          where question.module_id = m.id
        ), '[]'::jsonb),
        'tasks', coalesce((
          select jsonb_agg(jsonb_build_object(
            'title', task.title,
            'done', coalesce(tp.done, false),
            'completedAt', case when coalesce(tp.done, false) then tp.done_at else null end
          ) order by task.position)
          from public.track_tasks task
          left join public.track_task_progress tp
            on tp.task_id = task.id and tp.user_id = s.owner_id
          where task.module_id = m.id
        ), '[]'::jsonb)
      ) order by m.position), '[]'::jsonb)
      from public.track_modules m
      where m.track_id = t.id
    ),
    'challenges', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title', c.title,
        'done', coalesce(cp.done, false),
        'type', c.type
      ) order by c.position), '[]'::jsonb)
      from public.track_challenges c
      left join public.track_challenge_progress cp
        on cp.challenge_id = c.id and cp.user_id = s.owner_id
      where c.track_id = t.id
    )
  )
  from public.track_shares s
  join public.tracks t on t.id = s.track_id
  join public.profiles p on p.id = s.owner_id
  where s.token::text = p_token
  limit 1
$$;

revoke all on function public.get_public_share(text) from public, anon;
grant execute on function public.get_public_share(text) to anon, authenticated;
