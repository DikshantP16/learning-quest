create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  requested_username text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  requested_name text := new.raw_user_meta_data ->> 'display_name';
begin
  if requested_username !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Choose a username between 3 and 24 characters using letters, numbers, and underscores.';
  end if;
  if requested_username in (
    'admin','administrator','support','help','root','learningquest','learning_quest',
    'moderator','system','null','undefined'
  ) then
    raise exception 'That username is reserved.';
  end if;
  insert into public.profiles(id, email, username, display_name)
  values (
    new.id,
    lower(trim(coalesce(new.email, ''))),
    requested_username,
    coalesce(nullif(trim(requested_name), ''), 'Learner')
  );
  return new;
end;
$$;
