create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  requested_username text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  requested_name text := new.raw_user_meta_data ->> 'display_name';
  email_local text := lower(split_part(coalesce(new.email, ''), '@', 1));
  base_username text;
  candidate text;
  attempt integer := 0;
begin
  if requested_username ~ '^[a-z0-9_]{3,24}$' then
    if requested_username in (
      'admin','administrator','support','help','root','learningquest','learning_quest',
      'moderator','system','null','undefined'
    ) then
      raise exception 'That username is reserved.';
    end if;
    if exists (
      select 1 from public.profiles
      where lower(username) = requested_username
    ) then
      raise exception 'That username is already taken. Choose another.';
    end if;
    base_username := requested_username;
  else
    base_username := lower(regexp_replace(email_local, '[^a-z0-9_]', '_', 'g'));
    base_username := regexp_replace(base_username, '^_*|_*$', '', 'g');
    if char_length(base_username) < 3 then
      base_username := 'learner';
    elsif char_length(base_username) > 24 then
      base_username := substr(base_username, 1, 24);
    end if;
    if base_username in (
      'admin','administrator','support','help','root','learningquest','learning_quest',
      'moderator','system','null','undefined'
    ) then
      base_username := 'learner';
    end if;

    candidate := base_username;
    while exists (
      select 1 from public.profiles
      where lower(username) = candidate
    ) loop
      attempt := attempt + 1;
      candidate := substr(base_username, 1, greatest(3, 24 - char_length(attempt::text) - 1))
        || '_' || attempt::text;
    end loop;
    base_username := candidate;
  end if;

  insert into public.profiles(id, email, username, display_name)
  values (
    new.id,
    lower(trim(coalesce(new.email, ''))),
    base_username,
    coalesce(nullif(trim(requested_name), ''), nullif(initcap(replace(email_local, '_', ' ')), ''), 'Learner')
  );
  return new;
exception
  when unique_violation then
    raise exception using
      message = 'That username is already taken. Choose another.',
      errcode = '23505';
end;
$$;
