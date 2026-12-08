-- One-time operator procedure. This is not a migration or public endpoint.
-- First provision the Auth user through the approved Supabase account workflow.
-- Verify the user's Auth UUID independently, then replace the NULL below.
-- Never put a password or service-role key in this file.
do $bootstrap$
declare
  target_user_id uuid := null;
begin
  if target_user_id is null then
    raise exception 'Set target_user_id to the independently verified Auth user UUID before running this procedure.';
  end if;

  if not exists (
    select 1
    from auth.users auth_user
    join public.profiles profile on profile.id = auth_user.id
    where auth_user.id = target_user_id
      and lower(auth_user.email) = 'pdikshant242@gmail.com'
      and lower(profile.email) = 'pdikshant242@gmail.com'
      and lower(profile.username) = 'dikshantadmin'
  ) then
    raise exception 'The verified Auth user does not match the requested Learning Quest username and email.';
  end if;

  lock table public.admin_memberships in share row exclusive mode;

  if exists (
    select 1
    from public.admin_memberships membership
    where membership.user_id <> target_user_id
      and membership.role = 'admin'
  ) then
    raise exception 'An administrator is already provisioned. Use the authorized role-management workflow.';
  end if;

  if exists (
    select 1
    from public.admin_memberships membership
    where membership.user_id = target_user_id
      and membership.role <> 'admin'
  ) then
    raise exception 'The target already has a different privileged role; review it instead of replacing it.';
  end if;

  insert into public.admin_memberships(user_id, role, permissions, created_by)
  values (target_user_id, 'admin', '{}'::text[], null)
  on conflict (user_id) do nothing;

  if not exists (
    select 1
    from public.admin_audit_log audit
    where audit.action = 'admin.bootstrap'
      and audit.entity_id = target_user_id::text
  ) then
    perform public.admin_write_audit(
      null,
      'admin.bootstrap',
      'admin_membership',
      target_user_id::text,
      target_user_id,
      true,
      null,
      jsonb_build_object('role', 'admin'),
      jsonb_build_object('provisioningMethod', 'approved_operator_workflow')
    );
  end if;
end;
$bootstrap$;
