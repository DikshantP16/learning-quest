create table public.admin_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'tester')),
  permissions text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint admin_memberships_known_permissions check (
    permissions <@ array[
      'users.read', 'users.update', 'users.suspend', 'users.delete', 'roles.manage',
      'tracks.read', 'tracks.create', 'tracks.update', 'tracks.delete', 'content.manage',
      'progress.read', 'progress.correct', 'progress.reset', 'rewards.manage',
      'shares.read', 'shares.manage', 'audit.read'
    ]::text[]
  ),
  constraint admin_testers_read_only check (
    role = 'admin' or permissions <@ array[
      'users.read', 'tracks.read', 'progress.read', 'shares.read', 'audit.read'
    ]::text[]
  )
);

alter table public.admin_memberships enable row level security;
revoke all on public.admin_memberships from public, anon, authenticated;
grant select on public.admin_memberships to authenticated;

create policy "Admins can read their own membership"
on public.admin_memberships
for select to authenticated
using ((select auth.uid()) = user_id);

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  target_user_id uuid,
  action text not null check (char_length(action) between 1 and 100),
  entity_type text not null check (char_length(entity_type) between 1 and 80),
  entity_id text,
  success boolean not null,
  before_values jsonb,
  after_values jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_audit_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint admin_audit_before_object check (
    before_values is null or jsonb_typeof(before_values) = 'object'
  ),
  constraint admin_audit_after_object check (
    after_values is null or jsonb_typeof(after_values) = 'object'
  )
);

create index admin_audit_log_created_idx
on public.admin_audit_log (created_at desc);

create index admin_audit_log_actor_created_idx
on public.admin_audit_log (actor_user_id, created_at desc);

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;
grant select on public.admin_audit_log to authenticated;

create function public.admin_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(
    p_permission = any(array[
      'users.read', 'users.update', 'users.suspend', 'users.delete', 'roles.manage',
      'tracks.read', 'tracks.create', 'tracks.update', 'tracks.delete', 'content.manage',
      'progress.read', 'progress.correct', 'progress.reset', 'rewards.manage',
      'shares.read', 'shares.manage', 'audit.read'
    ]::text[])
    and exists (
      select 1
      from public.admin_memberships membership
      where membership.user_id = auth.uid()
        and (membership.role = 'admin' or p_permission = any(membership.permissions))
    ),
    false
  );
$$;

create function public.admin_assert_permission(p_permission text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.admin_has_permission(p_permission) then
    raise exception using message = 'You do not have permission to access this admin feature.',
      errcode = '42501';
  end if;
end;
$$;

create function public.admin_write_audit(
  p_actor_user_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_target_user_id uuid,
  p_success boolean,
  p_before_values jsonb default null,
  p_after_values jsonb default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.admin_audit_log (
    actor_user_id, action, entity_type, entity_id, target_user_id,
    success, before_values, after_values, metadata
  )
  values (
    p_actor_user_id, p_action, p_entity_type, p_entity_id, p_target_user_id,
    p_success, p_before_values, p_after_values, coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

create policy "Admins can read audit history"
on public.admin_audit_log
for select to authenticated
using (public.admin_has_permission('audit.read'));

create function public.admin_get_overview(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_days integer := coalesce(p_days, 30);
  v_since date;
  v_total_users bigint;
  v_new_users bigint;
  v_active_users bigint;
  v_total_tracks bigint;
  v_total_modules bigint;
  v_total_topics bigint;
  v_total_sessions bigint;
  v_total_shares bigint;
  v_user_growth jsonb;
  v_activity_trend jsonb;
  v_recent_users jsonb;
  v_recent_activity jsonb;
  v_active_tracks jsonb;
  v_recent_admin_actions jsonb;
begin
  perform public.admin_assert_permission('users.read');
  perform public.admin_assert_permission('tracks.read');
  perform public.admin_assert_permission('progress.read');
  perform public.admin_assert_permission('shares.read');
  perform public.admin_assert_permission('audit.read');

  if v_days not in (7, 30, 90) then
    raise exception using message = 'Choose a 7, 30, or 90 day reporting period.',
      errcode = '22023';
  end if;

  v_since := current_date - (v_days - 1);

  select count(*) into v_total_users from public.profiles;
  select count(*) into v_new_users
  from public.profiles
  where created_at >= v_since::timestamptz;
  select count(distinct user_id) into v_active_users
  from public.activity_events
  where created_at >= v_since::timestamptz;
  select count(*) into v_total_tracks from public.tracks;
  select count(*) into v_total_modules from public.track_modules;
  select count(*) into v_total_topics from public.track_topics;
  select count(*) into v_total_sessions from public.study_sessions;
  select count(*) into v_total_shares from public.track_shares;

  select coalesce(
    jsonb_agg(jsonb_build_object('date', to_char(days.day, 'YYYY-MM-DD'), 'count', coalesce(registrations.total, 0))
      order by days.day),
    '[]'::jsonb
  )
  into v_user_growth
  from (
    select v_since + offsets.day_offset as day
    from generate_series(0, v_days - 1) as offsets(day_offset)
  ) days
  left join (
    select created_at::date as day, count(*) as total
    from public.profiles
    where created_at >= v_since::timestamptz
    group by created_at::date
  ) registrations on registrations.day = days.day;

  select coalesce(
    jsonb_agg(jsonb_build_object('date', to_char(days.day, 'YYYY-MM-DD'), 'count', coalesce(events.total, 0))
      order by days.day),
    '[]'::jsonb
  )
  into v_activity_trend
  from (
    select v_since + offsets.day_offset as day
    from generate_series(0, v_days - 1) as offsets(day_offset)
  ) days
  left join (
    select created_at::date as day, count(*) as total
    from public.activity_events
    where created_at >= v_since::timestamptz
    group by created_at::date
  ) events on events.day = days.day;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_recent_users
  from (
    select id, username, display_name as "displayName", created_at as "createdAt"
    from public.profiles
    order by created_at desc
    limit 6
  ) recent;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_recent_activity
  from (
    select event.id, event.kind, event.xp_delta as "xpDelta",
      event.created_at as "createdAt", profile.display_name as "userName",
      profile.username, track.title as "trackTitle"
    from public.activity_events event
    join public.profiles profile on profile.id = event.user_id
    left join public.tracks track on track.id = event.track_id
    order by event.created_at desc
    limit 10
  ) recent;

  select coalesce(jsonb_agg(to_jsonb(active)), '[]'::jsonb)
  into v_active_tracks
  from (
    select track.id, track.title, count(event.id) as "activityCount"
    from public.tracks track
    join public.activity_events event
      on event.track_id = track.id
      and event.created_at >= v_since::timestamptz
    group by track.id, track.title
    order by count(event.id) desc, track.title
    limit 5
  ) active;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_recent_admin_actions
  from (
    select id, action, entity_type as "entityType", success, created_at as "createdAt"
    from public.admin_audit_log
    order by created_at desc
    limit 6
  ) recent;

  return jsonb_build_object(
    'periodDays', v_days,
    'metrics', jsonb_build_object(
      'totalUsers', v_total_users,
      'newUsers', v_new_users,
      'activeUsers', v_active_users,
      'totalTracks', v_total_tracks,
      'totalModules', v_total_modules,
      'totalTopics', v_total_topics,
      'totalSessions', v_total_sessions,
      'publicShares', v_total_shares
    ),
    'userGrowth', v_user_growth,
    'activityTrend', v_activity_trend,
    'recentUsers', v_recent_users,
    'recentActivity', v_recent_activity,
    'mostActiveTracks', v_active_tracks,
    'recentAdminActions', v_recent_admin_actions
  );
end;
$$;

create function public.admin_list_users(
  p_search text default '',
  p_role text default null,
  p_sort text default 'newest',
  p_created_after date default null,
  p_created_before date default null,
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_role text := nullif(lower(trim(coalesce(p_role, ''))), '');
  v_sort text := lower(trim(coalesce(p_sort, 'newest')));
  v_total bigint;
  v_items jsonb;
begin
  perform public.admin_assert_permission('users.read');
  perform public.admin_assert_permission('tracks.read');
  perform public.admin_assert_permission('progress.read');
  if char_length(v_search) > 100 then
    raise exception using message = 'Search text must be 100 characters or fewer.',
      errcode = '22023';
  end if;
  if (v_role is not null and v_role not in ('admin', 'tester', 'member'))
    or v_sort not in ('newest', 'oldest', 'activity')
    or (p_created_after is not null and p_created_before is not null
      and p_created_before < p_created_after) then
    raise exception using message = 'Choose valid user filters.',
      errcode = '22023';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000
    or p_page_size is null
    or p_page_size not in (10, 25, 50, 100) then
    raise exception using message = 'Choose a valid page and page size.',
      errcode = '22023';
  end if;

  select count(*) into v_total
  from public.profiles profile
  left join public.admin_memberships membership on membership.user_id = profile.id
  where (v_search = ''
    or profile.username ilike '%' || v_search || '%'
    or profile.display_name ilike '%' || v_search || '%'
    or profile.email ilike '%' || v_search || '%')
    and (v_role is null or coalesce(membership.role, 'member') = v_role)
    and (p_created_after is null or profile.created_at >= p_created_after::timestamptz)
    and (p_created_before is null or profile.created_at < (p_created_before + 1)::timestamptz);

  select coalesce(
    jsonb_agg(to_jsonb(page_rows) - 'sort_order' order by page_rows.sort_order),
    '[]'::jsonb
  )
  into v_items
  from (
    select profile.id, profile.username, profile.display_name as "displayName",
      profile.email, profile.avatar_path as "avatarPath",
      profile.created_at as "createdAt", profile.xp,
      coalesce(membership.role, 'member') as role,
      coalesce(track_totals.track_count, 0) as "trackCount",
      coalesce(progress_totals.done_steps, 0) as "completedSteps",
      coalesce(progress_totals.total_steps, 0) as "totalSteps",
      activity.last_activity as "lastActivityAt",
      row_number() over (
        order by
          case when v_sort = 'activity' then activity.last_activity end desc nulls last,
          case when v_sort = 'oldest' then profile.created_at end asc,
          case when v_sort = 'newest' then profile.created_at end desc,
          profile.id
      ) as sort_order
    from public.profiles profile
    left join public.admin_memberships membership on membership.user_id = profile.id
    left join lateral (
      select count(*) as track_count
      from public.tracks track
      where track.owner_id = profile.id
    ) track_totals on true
    left join lateral (
      select count(*) filter (where step.done) as done_steps, count(*) as total_steps
      from (
        select coalesce(task_progress.done, false) as done
        from public.tracks track
        join public.track_modules module on module.track_id = track.id
        join public.track_tasks task on task.module_id = module.id
        left join public.track_task_progress task_progress
          on task_progress.task_id = task.id and task_progress.user_id = profile.id
        where track.owner_id = profile.id
        union all
        select coalesce(challenge_progress.done, false) as done
        from public.tracks track
        join public.track_challenges challenge on challenge.track_id = track.id
        left join public.track_challenge_progress challenge_progress
          on challenge_progress.challenge_id = challenge.id and challenge_progress.user_id = profile.id
        where track.owner_id = profile.id
      ) step
    ) progress_totals on true
    left join lateral (
      select max(event.created_at) as last_activity
      from public.activity_events event
      where event.user_id = profile.id
    ) activity on true
    where (v_search = ''
      or profile.username ilike '%' || v_search || '%'
      or profile.display_name ilike '%' || v_search || '%'
      or profile.email ilike '%' || v_search || '%')
      and (v_role is null or coalesce(membership.role, 'member') = v_role)
      and (p_created_after is null or profile.created_at >= p_created_after::timestamptz)
      and (p_created_before is null or profile.created_at < (p_created_before + 1)::timestamptz)
    order by sort_order
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;

  return jsonb_build_object(
    'page', p_page, 'pageSize', p_page_size, 'total', v_total, 'items', v_items
  );
end;
$$;

create function public.admin_get_user_detail(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_profile jsonb;
  v_tracks jsonb;
  v_activity jsonb;
  v_sessions jsonb;
  v_shares jsonb;
  v_total_tracks bigint;
  v_total_events bigint;
  v_total_sessions bigint;
  v_done_steps bigint;
  v_total_steps bigint;
begin
  perform public.admin_assert_permission('users.read');
  perform public.admin_assert_permission('tracks.read');
  perform public.admin_assert_permission('progress.read');
  perform public.admin_assert_permission('shares.read');
  if p_user_id is null then
    raise exception using message = 'Choose a valid user.',
      errcode = '22023';
  end if;

  select jsonb_build_object(
    'id', profile.id,
    'username', profile.username,
    'displayName', profile.display_name,
    'email', profile.email,
    'avatarPath', profile.avatar_path,
    'createdAt', profile.created_at,
    'updatedAt', profile.updated_at,
    'xp', profile.xp,
    'role', coalesce(membership.role, 'member')
  )
  into v_profile
  from public.profiles profile
  left join public.admin_memberships membership on membership.user_id = profile.id
  where profile.id = p_user_id;

  if v_profile is null then
    raise exception using message = 'This user could not be found.',
      errcode = 'P0002';
  end if;

  select count(*) into v_total_tracks
  from public.tracks track where track.owner_id = p_user_id;
  select count(*) into v_total_events
  from public.activity_events event where event.user_id = p_user_id;
  select count(*) into v_total_sessions
  from public.study_sessions session where session.user_id = p_user_id;

  select count(*) filter (where step.done), count(*)
  into v_done_steps, v_total_steps
  from (
    select coalesce(task_progress.done, false) as done
    from public.tracks track
    join public.track_modules module on module.track_id = track.id
    join public.track_tasks task on task.module_id = module.id
    left join public.track_task_progress task_progress
      on task_progress.task_id = task.id and task_progress.user_id = p_user_id
    where track.owner_id = p_user_id
    union all
    select coalesce(challenge_progress.done, false) as done
    from public.tracks track
    join public.track_challenges challenge on challenge.track_id = track.id
    left join public.track_challenge_progress challenge_progress
      on challenge_progress.challenge_id = challenge.id and challenge_progress.user_id = p_user_id
    where track.owner_id = p_user_id
  ) step;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_tracks
  from (
    select track.id, track.title, track.subtitle, track.description,
      track.created_at as "createdAt", track.updated_at as "updatedAt",
      (select count(*) from public.track_modules module where module.track_id = track.id) as "moduleCount",
      (select count(*) from public.track_modules module
        join public.track_topics topic on topic.module_id = module.id
        where module.track_id = track.id) as "topicCount",
      (select count(*) from public.track_shares share where share.track_id = track.id) as "shareCount"
    from public.tracks track
    where track.owner_id = p_user_id
    order by track.created_at desc
    limit 50
  ) recent;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_activity
  from (
    select event.id, event.kind, event.xp_delta as "xpDelta",
      event.created_at as "createdAt", track.title as "trackTitle"
    from public.activity_events event
    left join public.tracks track on track.id = event.track_id
    where event.user_id = p_user_id
    order by event.created_at desc
    limit 25
  ) recent;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_sessions
  from (
    select session.id, session.started_at as "startedAt",
      session.ended_at as "endedAt", session.duration_seconds as "durationSeconds",
      track.title as "trackTitle"
    from public.study_sessions session
    left join public.tracks track on track.id = session.track_id
    where session.user_id = p_user_id
    order by session.started_at desc
    limit 10
  ) recent;

  select coalesce(jsonb_agg(to_jsonb(recent)), '[]'::jsonb)
  into v_shares
  from (
    select share.id, share.token, share.created_at as "createdAt",
      track.title as "trackTitle"
    from public.track_shares share
    join public.tracks track on track.id = share.track_id
    where share.owner_id = p_user_id
    order by share.created_at desc
    limit 25
  ) recent;

  return jsonb_build_object(
    'profile', v_profile,
    'summary', jsonb_build_object(
      'trackCount', v_total_tracks,
      'completedSteps', v_done_steps,
      'totalSteps', v_total_steps,
      'eventCount', v_total_events,
      'sessionCount', v_total_sessions
    ),
    'tracks', v_tracks,
    'activity', v_activity,
    'sessions', v_sessions,
    'shares', v_shares
  );
end;
$$;

create function public.admin_list_tracks(
  p_search text default '',
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_total bigint;
  v_items jsonb;
begin
  perform public.admin_assert_permission('tracks.read');
  perform public.admin_assert_permission('progress.read');
  perform public.admin_assert_permission('shares.read');
  if char_length(v_search) > 100 then
    raise exception using message = 'Search text must be 100 characters or fewer.',
      errcode = '22023';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000
    or p_page_size is null
    or p_page_size not in (10, 25, 50, 100) then
    raise exception using message = 'Choose a valid page and page size.',
      errcode = '22023';
  end if;

  select count(*) into v_total
  from public.tracks track
  join public.profiles owner on owner.id = track.owner_id
  where v_search = ''
    or track.title ilike '%' || v_search || '%'
    or owner.username ilike '%' || v_search || '%'
    or owner.display_name ilike '%' || v_search || '%';

  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select track.id, track.title, track.subtitle, track.description,
      track.owner_id as "ownerId", owner.display_name as "ownerName",
      owner.username as "ownerUsername", track.created_at as "createdAt",
      track.updated_at as "updatedAt",
      (select count(*) from public.track_modules module where module.track_id = track.id) as "moduleCount",
      (select count(*) from public.track_modules module
        join public.track_topics topic on topic.module_id = module.id
        where module.track_id = track.id) as "topicCount",
      (select count(*) from public.track_tasks task
        join public.track_modules module on module.id = task.module_id
        where module.track_id = track.id) +
      (select count(*) from public.track_challenges challenge
        where challenge.track_id = track.id) as "stepCount",
      (select count(*) from public.track_shares share where share.track_id = track.id) as "shareCount",
      (select count(*) from public.track_task_progress progress
        join public.track_tasks task on task.id = progress.task_id
        join public.track_modules module on module.id = task.module_id
        where module.track_id = track.id and progress.user_id = track.owner_id and progress.done) +
      (select count(*) from public.track_challenge_progress progress
        join public.track_challenges challenge on challenge.id = progress.challenge_id
        where challenge.track_id = track.id and progress.user_id = track.owner_id and progress.done) as "completedSteps"
    from public.tracks track
    join public.profiles owner on owner.id = track.owner_id
    where v_search = ''
      or track.title ilike '%' || v_search || '%'
      or owner.username ilike '%' || v_search || '%'
      or owner.display_name ilike '%' || v_search || '%'
    order by track.created_at desc, track.id
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;

  return jsonb_build_object(
    'page', p_page, 'pageSize', p_page_size, 'total', v_total, 'items', v_items
  );
end;
$$;

create function public.admin_list_activity(
  p_search text default '',
  p_kind text default null,
  p_days integer default 30,
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_days integer := coalesce(p_days, 30);
  v_total bigint;
  v_items jsonb;
begin
  perform public.admin_assert_permission('progress.read');
  if char_length(v_search) > 100 or v_days not in (7, 30, 90)
    or (p_kind is not null and p_kind not in ('task_completed', 'challenge_completed', 'study_session')) then
    raise exception using message = 'Choose valid activity filters.',
      errcode = '22023';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000
    or p_page_size is null
    or p_page_size not in (10, 25, 50, 100) then
    raise exception using message = 'Choose a valid page and page size.',
      errcode = '22023';
  end if;

  select count(*) into v_total
  from public.activity_events event
  join public.profiles profile on profile.id = event.user_id
  left join public.tracks track on track.id = event.track_id
  where event.created_at >= (current_date - (v_days - 1))::timestamptz
    and (p_kind is null or event.kind = p_kind)
    and (v_search = '' or profile.username ilike '%' || v_search || '%'
      or profile.display_name ilike '%' || v_search || '%'
      or track.title ilike '%' || v_search || '%');

  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select event.id, event.kind, event.xp_delta as "xpDelta",
      event.created_at as "createdAt", event.user_id as "userId",
      profile.display_name as "userName", profile.username,
      track.title as "trackTitle",
      session.duration_seconds as "durationSeconds"
    from public.activity_events event
    join public.profiles profile on profile.id = event.user_id
    left join public.tracks track on track.id = event.track_id
    left join public.study_sessions session
      on session.id::text = event.metadata ->> 'session_id'
      and event.kind = 'study_session'
    where event.created_at >= (current_date - (v_days - 1))::timestamptz
      and (p_kind is null or event.kind = p_kind)
      and (v_search = '' or profile.username ilike '%' || v_search || '%'
        or profile.display_name ilike '%' || v_search || '%'
        or track.title ilike '%' || v_search || '%')
    order by event.created_at desc, event.id
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;

  return jsonb_build_object(
    'page', p_page, 'pageSize', p_page_size, 'total', v_total, 'items', v_items
  );
end;
$$;

create function public.admin_list_shares(
  p_search text default '',
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_total bigint;
  v_items jsonb;
begin
  perform public.admin_assert_permission('shares.read');
  if char_length(v_search) > 100 then
    raise exception using message = 'Search text must be 100 characters or fewer.',
      errcode = '22023';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000
    or p_page_size is null
    or p_page_size not in (10, 25, 50, 100) then
    raise exception using message = 'Choose a valid page and page size.',
      errcode = '22023';
  end if;

  select count(*) into v_total
  from public.track_shares share
  join public.tracks track on track.id = share.track_id
  join public.profiles owner on owner.id = share.owner_id
  where v_search = ''
    or track.title ilike '%' || v_search || '%'
    or owner.username ilike '%' || v_search || '%'
    or owner.display_name ilike '%' || v_search || '%';

  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select share.id, share.owner_id as "ownerId",
      owner.display_name as "ownerName", owner.username as "ownerUsername",
      track.id as "trackId", track.title as "trackTitle",
      share.token, share.created_at as "createdAt"
    from public.track_shares share
    join public.tracks track on track.id = share.track_id
    join public.profiles owner on owner.id = share.owner_id
    where v_search = ''
      or track.title ilike '%' || v_search || '%'
      or owner.username ilike '%' || v_search || '%'
      or owner.display_name ilike '%' || v_search || '%'
    order by share.created_at desc, share.id
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;

  return jsonb_build_object(
    'page', p_page, 'pageSize', p_page_size, 'total', v_total, 'items', v_items
  );
end;
$$;

create function public.admin_list_audit(
  p_search text default '',
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_total bigint;
  v_items jsonb;
begin
  perform public.admin_assert_permission('audit.read');
  if char_length(v_search) > 100 then
    raise exception using message = 'Search text must be 100 characters or fewer.',
      errcode = '22023';
  end if;
  if p_page is null or p_page < 1 or p_page > 100000
    or p_page_size is null
    or p_page_size not in (10, 25, 50, 100) then
    raise exception using message = 'Choose a valid page and page size.',
      errcode = '22023';
  end if;

  select count(*) into v_total
  from public.admin_audit_log audit
  where v_search = ''
    or audit.action ilike '%' || v_search || '%'
    or audit.entity_type ilike '%' || v_search || '%'
    or audit.entity_id ilike '%' || v_search || '%'
    or audit.target_user_id::text ilike '%' || v_search || '%'
    or audit.actor_user_id::text ilike '%' || v_search || '%';

  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select id, actor_user_id as "actorUserId", target_user_id as "targetUserId",
      action, entity_type as "entityType", entity_id as "entityId", success,
      before_values as "beforeValues", after_values as "afterValues",
      metadata, created_at as "createdAt"
    from public.admin_audit_log audit
    where v_search = ''
      or audit.action ilike '%' || v_search || '%'
      or audit.entity_type ilike '%' || v_search || '%'
      or audit.entity_id ilike '%' || v_search || '%'
      or audit.target_user_id::text ilike '%' || v_search || '%'
      or audit.actor_user_id::text ilike '%' || v_search || '%'
    order by created_at desc, id
    limit p_page_size offset (p_page - 1) * p_page_size
  ) page_rows;

  return jsonb_build_object(
    'page', p_page, 'pageSize', p_page_size, 'total', v_total, 'items', v_items
  );
end;
$$;

create function public.admin_update_user_profile(
  p_user_id uuid,
  p_display_name text,
  p_username text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid := auth.uid();
  v_before jsonb;
  v_after jsonb;
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_username text := lower(trim(coalesce(p_username, '')));
begin
  if not public.admin_has_permission('users.update') then
    perform public.admin_write_audit(v_actor, 'users.profile.update', 'profile',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'permission_denied'));
    return jsonb_build_object('ok', false, 'error', 'permission_denied');
  end if;
  if p_user_id is null or char_length(v_display_name) not between 1 and 80
    or v_username !~ '^[a-z0-9_]{3,24}$'
    or v_username in (
      'admin', 'administrator', 'support', 'help', 'root', 'learningquest',
      'learning_quest', 'moderator', 'system', 'null', 'undefined'
    ) then
    perform public.admin_write_audit(v_actor, 'users.profile.update', 'profile',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'invalid_input'));
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;

  select jsonb_build_object('displayName', display_name, 'username', username)
  into v_before
  from public.profiles
  where id = p_user_id;
  if v_before is null then
    perform public.admin_write_audit(v_actor, 'users.profile.update', 'profile',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'not_found'));
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  begin
    update public.profiles
    set display_name = v_display_name, username = v_username
    where id = p_user_id;
  exception when unique_violation then
    perform public.admin_write_audit(v_actor, 'users.profile.update', 'profile',
      p_user_id::text, p_user_id, false, v_before, null,
      jsonb_build_object('reason', 'username_taken'));
    return jsonb_build_object('ok', false, 'error', 'username_taken');
  end;

  v_after := jsonb_build_object('displayName', v_display_name, 'username', v_username);
  perform public.admin_write_audit(v_actor, 'users.profile.update', 'profile',
    p_user_id::text, p_user_id, true, v_before, v_after);
  return jsonb_build_object('ok', true, 'profile', v_after);
end;
$$;

create function public.admin_set_user_role(
  p_user_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid := auth.uid();
  v_before jsonb;
  v_role text := lower(trim(coalesce(p_role, 'member')));
  v_admin_count bigint;
begin
  if not public.admin_has_permission('roles.manage') then
    perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'permission_denied'));
    return jsonb_build_object('ok', false, 'error', 'permission_denied');
  end if;
  if p_user_id is null or v_role not in ('admin', 'tester', 'member') then
    perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'invalid_input'));
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;
  if v_actor = p_user_id then
    perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'self_role_change'));
    return jsonb_build_object('ok', false, 'error', 'self_role_change');
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
      p_user_id::text, p_user_id, false, null, null,
      jsonb_build_object('reason', 'not_found'));
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  lock table public.admin_memberships in share row exclusive mode;

  select jsonb_build_object('role', membership.role, 'permissions', membership.permissions)
  into v_before
  from public.admin_memberships membership
  where membership.user_id = p_user_id;

  if coalesce(v_before ->> 'role', 'member') = v_role then
    return jsonb_build_object('ok', true, 'role', v_role, 'changed', false);
  end if;

  if coalesce(v_before ->> 'role', 'member') = 'admin' and v_role <> 'admin' then
    select count(*) into v_admin_count
    from public.admin_memberships
    where role = 'admin';
    if v_admin_count <= 1 then
      perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
        p_user_id::text, p_user_id, false, v_before, null,
        jsonb_build_object('reason', 'final_admin'));
      return jsonb_build_object('ok', false, 'error', 'final_admin');
    end if;
  end if;

  if v_role = 'member' then
    delete from public.admin_memberships where user_id = p_user_id;
  else
    insert into public.admin_memberships(user_id, role, permissions, created_by)
    values (
      p_user_id,
      v_role,
      case when v_role = 'tester'
        then array['users.read', 'tracks.read', 'progress.read', 'shares.read', 'audit.read']::text[]
        else '{}'::text[]
      end,
      v_actor
    )
    on conflict (user_id) do update
      set role = excluded.role, permissions = excluded.permissions;
  end if;

  perform public.admin_write_audit(v_actor, 'roles.change', 'admin_membership',
    p_user_id::text, p_user_id, true, v_before,
    case when v_role = 'member' then null else jsonb_build_object('role', v_role) end);
  return jsonb_build_object('ok', true, 'role', v_role, 'changed', true);
end;
$$;

create function public.admin_revoke_share(p_share_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid := auth.uid();
  v_share record;
  v_before jsonb;
begin
  if not public.admin_has_permission('shares.manage') then
    perform public.admin_write_audit(v_actor, 'shares.revoke', 'track_share',
      p_share_id::text, null, false, null, null,
      jsonb_build_object('reason', 'permission_denied'));
    return jsonb_build_object('ok', false, 'error', 'permission_denied');
  end if;
  if p_share_id is null then
    perform public.admin_write_audit(v_actor, 'shares.revoke', 'track_share',
      null, null, false, null, null,
      jsonb_build_object('reason', 'invalid_input'));
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;

  select share.id, share.owner_id, share.track_id, track.title
  into v_share
  from public.track_shares share
  join public.tracks track on track.id = share.track_id
  where share.id = p_share_id;
  if not found then
    perform public.admin_write_audit(v_actor, 'shares.revoke', 'track_share',
      p_share_id::text, null, false, null, null,
      jsonb_build_object('reason', 'not_found'));
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  v_before := jsonb_build_object('trackTitle', v_share.title, 'ownerId', v_share.owner_id);
  delete from public.track_shares where id = p_share_id;
  perform public.admin_write_audit(v_actor, 'shares.revoke', 'track_share',
    p_share_id::text, v_share.owner_id, true, v_before, null);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_has_permission(text) from public, anon;
revoke all on function public.admin_assert_permission(text) from public, anon;
revoke all on function public.admin_write_audit(uuid, text, text, text, uuid, boolean, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.admin_get_overview(integer) from public, anon;
revoke all on function public.admin_list_users(text, text, text, date, date, integer, integer) from public, anon;
revoke all on function public.admin_get_user_detail(uuid) from public, anon;
revoke all on function public.admin_list_tracks(text, integer, integer) from public, anon;
revoke all on function public.admin_list_activity(text, text, integer, integer, integer) from public, anon;
revoke all on function public.admin_list_shares(text, integer, integer) from public, anon;
revoke all on function public.admin_list_audit(text, integer, integer) from public, anon;
revoke all on function public.admin_update_user_profile(uuid, text, text) from public, anon;
revoke all on function public.admin_set_user_role(uuid, text) from public, anon;
revoke all on function public.admin_revoke_share(uuid) from public, anon;

grant execute on function public.admin_has_permission(text) to authenticated;
grant execute on function public.admin_assert_permission(text) to authenticated;
grant execute on function public.admin_get_overview(integer) to authenticated;
grant execute on function public.admin_list_users(text, text, text, date, date, integer, integer) to authenticated;
grant execute on function public.admin_get_user_detail(uuid) to authenticated;
grant execute on function public.admin_list_tracks(text, integer, integer) to authenticated;
grant execute on function public.admin_list_activity(text, text, integer, integer, integer) to authenticated;
grant execute on function public.admin_list_shares(text, integer, integer) to authenticated;
grant execute on function public.admin_list_audit(text, integer, integer) to authenticated;
grant execute on function public.admin_update_user_profile(uuid, text, text) to authenticated;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;
grant execute on function public.admin_revoke_share(uuid) to authenticated;
