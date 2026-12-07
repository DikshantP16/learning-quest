drop function if exists public.create_track_share(uuid);

alter table public.track_shares
  alter column token type text using token::text,
  alter column token set default substr(replace(replace(encode(extensions.gen_random_bytes(9), 'base64'), '+', '-'), '/', '_'), 1, 12);

create or replace function public.create_track_share(p_track_id uuid)
returns text language plpgsql
security definer set search_path=pg_catalog, public
as $$
declare
  v_token text;
  v_profile record;
  v_snapshot jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.tracks t where t.id=p_track_id and t.owner_id=auth.uid()) then
    raise exception 'Track not found';
  end if;

  loop
    v_token := substr(
      replace(replace(encode(extensions.gen_random_bytes(9), 'base64'), '+', '-'), '/', '_'),
      1,
      12
    );
    exit when not exists(select 1 from public.track_shares s where s.token=v_token);
  end loop;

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

revoke all on function public.create_track_share(uuid) from public, anon;
grant execute on function public.create_track_share(uuid) to authenticated;
