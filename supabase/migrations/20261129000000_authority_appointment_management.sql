begin;

create table if not exists public.authority_appointment_history (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null,
  target_name text not null,
  action text not null check (action in ('AUTHORITY_APPOINTED', 'AUTHORITY_REASSIGNED', 'AUTHORITY_REVOKED')),
  actor_id uuid,
  actor_name text not null,
  previous_department_id uuid,
  department_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists authority_appointment_history_target_idx
  on public.authority_appointment_history(target_id, created_at desc, id desc);
create index if not exists authority_appointment_history_created_idx
  on public.authority_appointment_history(created_at desc, id desc);

alter table public.authority_appointment_history enable row level security;

drop policy if exists authority_appointment_history_read on public.authority_appointment_history;
create policy authority_appointment_history_read
on public.authority_appointment_history for select to authenticated
using (public.is_admin() or target_id = auth.uid());

revoke all on public.authority_appointment_history from public, anon, authenticated, service_role;
grant select on public.authority_appointment_history to authenticated;

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  bootstrap_target text;
  admin_target text;
  admin_operation text;
  application_id uuid;
begin
  if new.role is not distinct from old.role
     and new.department_id is not distinct from old.department_id
     and new.is_active is not distinct from old.is_active then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.department_id is distinct from old.department_id then
    bootstrap_target := pg_catalog.current_setting('wardwatch.first_super_admin_bootstrap', true);
    if session_user = 'postgres'
       and bootstrap_target = new.id::text
       and old.role = 'ADMIN'
       and new.role = 'SUPER_ADMIN'
       and not exists (select 1 from public.profiles where role = 'SUPER_ADMIN')
       and exists (select 1 from auth.users u where u.id = new.id) then
      return new;
    end if;

    application_id := null;
    begin
      application_id := pg_catalog.current_setting('wardwatch.authority_application_id', true)::uuid;
    exception when others then
      application_id := null;
    end;
    if application_id is not null
       and public.is_admin()
       and old.role = 'CITIZEN'
       and new.role = 'AUTHORITY'
       and exists (
         select 1
         from public.authority_applications a
         where a.id = application_id
           and a.applicant_id = new.id
           and a.status = 'APPROVED'
           and a.reviewed_by = auth.uid()
           and a.approved_department_id = new.department_id
       ) then
      return new;
    end if;

    admin_target := pg_catalog.current_setting('wardwatch.admin_target_id', true);
    admin_operation := pg_catalog.current_setting('wardwatch.admin_operation', true);

    if public.is_admin()
       and admin_target = new.id::text
       and admin_operation = 'AUTHORITY_REASSIGN'
       and old.role = 'AUTHORITY'
       and new.role = 'AUTHORITY'
       and new.department_id is not null then
      return new;
    end if;
    if public.is_admin()
       and admin_target = new.id::text
       and admin_operation = 'AUTHORITY_REVOKE'
       and old.role = 'AUTHORITY'
       and new.role = 'CITIZEN'
       and new.department_id is null then
      return new;
    end if;

    if public.is_super_admin()
       and admin_target = new.id::text
       and admin_operation in ('APPOINT', 'REVOKE') then
      if admin_operation = 'APPOINT'
         and old.role = 'CITIZEN'
         and new.role = 'ADMIN'
         and new.department_id is null then
        return new;
      end if;
      if admin_operation = 'REVOKE'
         and old.role = 'ADMIN'
         and new.role = 'CITIZEN'
         and new.department_id is null then
        return new;
      end if;
    end if;

    raise exception 'Only an authorized database operation may change roles or departments'
      using errcode = '42501';
  end if;

  if new.is_active is distinct from old.is_active then
    if not public.is_super_admin()
       or pg_catalog.current_setting('wardwatch.account_status_target_id', true) <> new.id::text then
      raise exception 'Only Super Admin account management may change account status'
        using errcode = '42501';
    end if;
  end if;

  return new;
end
$$;

create or replace function public.record_authority_appointment_history()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  event_action text;
  actor_name text;
begin
  if old.role is distinct from new.role and new.role = 'AUTHORITY' then
    event_action := 'AUTHORITY_APPOINTED';
  elsif old.role = 'AUTHORITY' and new.role is distinct from old.role then
    event_action := 'AUTHORITY_REVOKED';
  elsif old.role = 'AUTHORITY' and new.role = 'AUTHORITY'
        and old.department_id is distinct from new.department_id then
    event_action := 'AUTHORITY_REASSIGNED';
  else
    return new;
  end if;

  select coalesce(nullif(pg_catalog.btrim(p.full_name), ''), p.id::text)
  into actor_name
  from public.profiles p
  where p.id = auth.uid();

  insert into public.authority_appointment_history(
    target_id, target_name, action, actor_id, actor_name,
    previous_department_id, department_id
  )
  values (
    new.id,
    coalesce(nullif(pg_catalog.btrim(new.full_name), ''), new.id::text),
    event_action,
    auth.uid(),
    coalesce(actor_name, 'System'),
    old.department_id,
    new.department_id
  );
  return new;
end
$$;

drop trigger if exists profiles_authority_appointment_history on public.profiles;
create trigger profiles_authority_appointment_history
after update on public.profiles
for each row execute function public.record_authority_appointment_history();

create or replace function public.admin_reassign_authority(
  p_authority_id uuid,
  p_department_id uuid
)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
  old_department_id uuid;
begin
  perform public.assert_admin();

  if p_department_id is null or not exists (
    select 1 from public.departments d where d.id = p_department_id
  ) then
    raise exception 'Select a valid department' using errcode = '22023';
  end if;

  select * into target
  from public.profiles
  where id = p_authority_id and role = 'AUTHORITY' and is_active
  for update;
  if not found then
    raise exception 'Target must be an existing active Authority' using errcode = '22023';
  end if;
  if target.department_id is not distinct from p_department_id then
    raise exception 'Authority is already assigned to this department' using errcode = '22023';
  end if;
  old_department_id := target.department_id;
  if exists (
    select 1
    from public.assignments a
    join public.reports r on r.id = a.report_id
    where a.authority_id = p_authority_id
      and r.status in ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLUTION_SUBMITTED',
                       'REVISION_REQUESTED', 'REOPEN_REQUESTED', 'REOPENED')
  ) then
    raise exception 'Resolve or reassign this Authority''s active tasks before changing departments'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.admin_target_id', p_authority_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'AUTHORITY_REASSIGN', true);
  update public.profiles
  set department_id = p_department_id, updated_at = now()
  where id = p_authority_id and role = 'AUTHORITY'
  returning * into target;
  if not found then
    raise exception 'Authority reassignment failed' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.admin_target_id', '', true);
  perform pg_catalog.set_config('wardwatch.admin_operation', '', true);

  perform public.audit_event(
    'AUTHORITY_REASSIGNED',
    'profile',
    p_authority_id,
    jsonb_build_object('previous_department_id', old_department_id, 'department_id', p_department_id)
  );
  perform public.notify_user(
    p_authority_id,
    'Department assignment updated',
    'Your Authority department assignment has been updated.',
    '/authority/dashboard'
  );
  return target;
end
$$;

create or replace function public.admin_revoke_authority(p_authority_id uuid)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
  old_department_id uuid;
begin
  perform public.assert_admin();

  select * into target
  from public.profiles
  where id = p_authority_id and role = 'AUTHORITY'
  for update;
  if not found then
    raise exception 'Target must be an existing Authority' using errcode = '22023';
  end if;

  old_department_id := target.department_id;
  if exists (
    select 1
    from public.assignments a
    join public.reports r on r.id = a.report_id
    where a.authority_id = p_authority_id
      and r.status in ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLUTION_SUBMITTED',
                       'REVISION_REQUESTED', 'REOPEN_REQUESTED', 'REOPENED')
  ) then
    raise exception 'Resolve or reassign this Authority''s active tasks before revocation'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.admin_target_id', p_authority_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'AUTHORITY_REVOKE', true);
  update public.profiles
  set role = 'CITIZEN', department_id = null, updated_at = now()
  where id = p_authority_id and role = 'AUTHORITY'
  returning * into target;
  if not found then
    raise exception 'Authority revocation failed' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.admin_target_id', '', true);
  perform pg_catalog.set_config('wardwatch.admin_operation', '', true);

  perform public.audit_event(
    'AUTHORITY_REVOKED',
    'profile',
    p_authority_id,
    jsonb_build_object('previous_department_id', old_department_id)
  );
  perform public.notify_user(
    p_authority_id,
    'Authority appointment revoked',
    'Your Authority appointment has been revoked. Your account and submitted reports remain available.',
    '/citizen/dashboard'
  );
  return target;
end
$$;

create or replace function public.admin_reassign_authority_assignment(
  p_assignment_id uuid,
  p_authority_id uuid,
  p_expected_authority_id uuid
)
returns public.assignments
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  assignment public.assignments;
  target public.profiles;
  report public.reports;
  previous_authority_id uuid;
begin
  perform public.assert_admin();

  select a.* into assignment
  from public.assignments a
  where a.id = p_assignment_id
  for update;
  if not found then
    raise exception 'Active assignment not found' using errcode = 'P0002';
  end if;

  select r.* into report
  from public.reports r
  where r.id = assignment.report_id
    and r.status in ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLUTION_SUBMITTED',
                     'REVISION_REQUESTED', 'REOPEN_REQUESTED', 'REOPENED')
  for update;
  if not found then
    raise exception 'Active report for assignment not found' using errcode = 'P0002';
  end if;
  if assignment.authority_id <> p_expected_authority_id then
    raise exception 'Assignment is no longer assigned to the expected Authority' using errcode = '22023';
  end if;
  if assignment.authority_id = p_authority_id then
    raise exception 'Choose a different Authority for reassignment' using errcode = '22023';
  end if;
  previous_authority_id := assignment.authority_id;

  select * into target
  from public.profiles
  where id = p_authority_id and role = 'AUTHORITY' and is_active
  for update;
  if not found or target.department_id is null then
    raise exception 'Target must be an active Authority assigned to a department'
      using errcode = '22023';
  end if;

  update public.assignments
  set authority_id = target.id,
      department_id = target.department_id,
      updated_at = now()
  where id = assignment.id
  returning * into assignment;

  perform public.audit_event(
    'AUTHORITY_TASK_REASSIGNED',
    'assignment',
    assignment.id,
    jsonb_build_object(
      'report_id', assignment.report_id,
      'previous_authority_id', previous_authority_id,
      'authority_id', target.id,
      'department_id', target.department_id
    )
  );
  perform public.notify_user(
    previous_authority_id,
    'Task reassigned',
    'An active report task has been reassigned to another Authority.',
    '/authority/tasks'
  );
  perform public.notify_user(
    target.id,
    'New assignment',
    'An active report task has been reassigned to you.',
    '/authority/tasks/' || assignment.id
  );
  perform public.notify_user(
    report.citizen_id,
    'Report assignment updated',
    'The Authority assigned to your report has changed.',
    '/citizen/reports/' || report.id
  );
  return assignment;
end
$$;

create or replace function public.admin_assign_report(
  p_report_id uuid,
  p_authority_id uuid,
  p_department_id uuid,
  p_remarks text default null
)
returns public.assignments
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  a public.assignments;
  r public.reports;
  target_authority public.profiles;
begin
  perform public.assert_admin();
  select * into target_authority
  from public.profiles
  where id = p_authority_id
    and role = 'AUTHORITY'
    and is_active
    and department_id = p_department_id
  for update;
  if not found then
    raise exception 'Authority is not active or assigned to this department' using errcode = '22023';
  end if;

  r := public.transition_report(
    p_report_id,
    array['VERIFIED']::public.report_status[],
    'ASSIGNED',
    p_remarks
  );
  insert into public.assignments(report_id, authority_id, department_id, assigned_by)
  values (r.id, p_authority_id, p_department_id, auth.uid())
  returning * into a;
  perform public.audit_event('REPORT_ASSIGNED', 'assignment', a.id);
  perform public.notify_user(p_authority_id, 'New assignment', 'A report has been assigned to you', '/authority/tasks/' || a.id);
  perform public.notify_user(r.citizen_id, 'Report assigned', 'Your report has been assigned to a department', '/citizen/reports/' || r.id);
  return a;
end
$$;

revoke all on function public.record_authority_appointment_history()
  from public, anon, authenticated, service_role;
revoke all on function public.admin_reassign_authority(uuid, uuid)
  from public, anon, service_role;
revoke all on function public.admin_revoke_authority(uuid)
  from public, anon, service_role;
revoke all on function public.admin_reassign_authority_assignment(uuid, uuid, uuid)
  from public, anon, service_role;
grant execute on function public.admin_reassign_authority(uuid, uuid) to authenticated;
grant execute on function public.admin_revoke_authority(uuid) to authenticated;
grant execute on function public.admin_reassign_authority_assignment(uuid, uuid, uuid) to authenticated;

alter function public.prevent_profile_role_change() set search_path = pg_catalog, public;
alter function public.record_authority_appointment_history() set search_path = pg_catalog, public;
alter function public.admin_reassign_authority(uuid, uuid) set search_path = pg_catalog, public;
alter function public.admin_revoke_authority(uuid) set search_path = pg_catalog, public;
alter function public.admin_reassign_authority_assignment(uuid, uuid, uuid) set search_path = pg_catalog, public;
alter function public.admin_assign_report(uuid, uuid, uuid, text) set search_path = pg_catalog, public;

commit;
