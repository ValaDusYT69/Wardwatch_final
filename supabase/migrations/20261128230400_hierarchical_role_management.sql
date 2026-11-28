begin;

alter table public.authority_applications
  add column if not exists approved_department_id uuid references public.departments(id);

update public.authority_applications
set approved_department_id = department_id
where status = 'APPROVED'
  and approved_department_id is null;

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
    if public.is_super_admin()
       and admin_target = new.id::text
       and admin_operation in ('APPOINT','REVOKE') then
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

create or replace function public.submit_authority_application(
  p_organization_name text,
  p_designation text,
  p_official_email text,
  p_contact_phone text,
  p_department_id uuid,
  p_ward_id uuid,
  p_jurisdiction_description text,
  p_justification text
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  applicant public.profiles;
  application public.authority_applications;
  reviewer public.profiles;
begin
  select * into applicant
  from public.profiles
  where id = auth.uid() and role = 'CITIZEN' and is_active
  for share;
  if not found then
    raise exception 'Only an active Citizen can submit an Authority application'
      using errcode = '42501';
  end if;
  if coalesce(pg_catalog.length(pg_catalog.btrim(p_organization_name)), 0) not between 2 and 160
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_designation)), 0) not between 2 and 120
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_contact_phone)), 0) not between 5 and 40
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_official_email)), 0) > 254
     or coalesce(pg_catalog.btrim(p_official_email), '') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_justification)), 0) not between 20 and 3000
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_jurisdiction_description)), 0) not between 10 and 1000 then
    raise exception 'Required Authority application fields are invalid'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.departments where id = p_department_id)
     or not exists (select 1 from public.wards where id = p_ward_id) then
    raise exception 'Invalid department or ward' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.authority_applications
    where applicant_id = auth.uid() and status = 'PENDING'
  ) then
    raise exception 'A pending Authority application already exists'
      using errcode = '22023';
  end if;

  insert into public.authority_applications(
    applicant_id, organization_name, designation, official_email, contact_phone,
    department_id, ward_id, jurisdiction_description, justification
  ) values (
    auth.uid(), pg_catalog.btrim(p_organization_name), pg_catalog.btrim(p_designation),
    lower(pg_catalog.btrim(p_official_email)), pg_catalog.btrim(p_contact_phone),
    p_department_id, p_ward_id, pg_catalog.btrim(p_jurisdiction_description),
    pg_catalog.btrim(p_justification)
  ) returning * into application;

  perform public.audit_event('AUTHORITY_APPLICATION_SUBMITTED', 'authority_application', application.id,
    jsonb_build_object('department_id', p_department_id, 'ward_id', p_ward_id));
  for reviewer in
    select p.* from public.profiles p
    where p.role in ('ADMIN','SUPER_ADMIN') and p.is_active
  loop
    perform public.notify_user(reviewer.id, 'Authority application submitted',
      'A Citizen submitted a new Authority application.', '/admin/authority-applications');
  end loop;
  return application;
end
$$;

create or replace function public.resubmit_authority_application(
  p_application_id uuid,
  p_organization_name text,
  p_designation text,
  p_official_email text,
  p_contact_phone text,
  p_department_id uuid,
  p_ward_id uuid,
  p_jurisdiction_description text,
  p_justification text
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  application public.authority_applications;
  applicant_id uuid;
  reviewer public.profiles;
begin
  select p.id into applicant_id
  from public.profiles p
  where p.id = auth.uid() and p.role = 'CITIZEN' and p.is_active
  for share;
  if not found then
    raise exception 'Only an active Citizen can resubmit an Authority application'
      using errcode = '42501';
  end if;
  if coalesce(pg_catalog.length(pg_catalog.btrim(p_organization_name)), 0) not between 2 and 160
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_designation)), 0) not between 2 and 120
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_contact_phone)), 0) not between 5 and 40
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_jurisdiction_description)), 0) not between 10 and 1000
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_justification)), 0) not between 20 and 3000
     or coalesce(pg_catalog.length(pg_catalog.btrim(p_official_email)), 0) > 254
     or coalesce(pg_catalog.btrim(p_official_email), '') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Required Authority application fields are invalid'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.departments where id = p_department_id)
     or not exists (select 1 from public.wards where id = p_ward_id) then
    raise exception 'Invalid department or ward' using errcode = '22023';
  end if;

  select * into application
  from public.authority_applications
  where id = p_application_id and applicant_id = auth.uid()
  for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if application.status not in ('NEEDS_INFORMATION','REJECTED') then
    raise exception 'Only rejected or information-requested applications may be updated'
      using errcode = '22023';
  end if;

  update public.authority_applications
  set organization_name = pg_catalog.btrim(p_organization_name),
      designation = pg_catalog.btrim(p_designation),
      official_email = lower(pg_catalog.btrim(p_official_email)),
      contact_phone = pg_catalog.btrim(p_contact_phone),
      department_id = p_department_id,
      approved_department_id = null,
      ward_id = p_ward_id,
      jurisdiction_description = pg_catalog.btrim(p_jurisdiction_description),
      justification = pg_catalog.btrim(p_justification),
      status = 'PENDING',
      review_notes = null,
      reviewed_by = null,
      reviewed_at = null,
      updated_at = now()
  where id = p_application_id
  returning * into application;
  perform public.audit_event('AUTHORITY_APPLICATION_RESUBMITTED', 'authority_application', application.id,
    jsonb_build_object('department_id', p_department_id, 'ward_id', p_ward_id));
  for reviewer in
    select p.* from public.profiles p
    where p.role in ('ADMIN','SUPER_ADMIN') and p.is_active
  loop
    perform public.notify_user(reviewer.id, 'Authority application resubmitted',
      'A Citizen resubmitted an Authority application for review.', '/admin/authority-applications');
  end loop;
  return application;
end
$$;

drop function if exists public.review_authority_application(uuid, text, text);
create or replace function public.review_authority_application(
  p_application_id uuid,
  p_decision text,
  p_review_notes text default null,
  p_final_department_id uuid default null
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  application public.authority_applications;
  applicant public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('APPROVED','REJECTED','NEEDS_INFORMATION') then
    raise exception 'Invalid application decision' using errcode = '22023';
  end if;
  if p_decision in ('REJECTED','NEEDS_INFORMATION')
     and (p_review_notes is null or pg_catalog.length(pg_catalog.btrim(p_review_notes)) < 10) then
    raise exception 'A review reason is required' using errcode = '22023';
  end if;
  if p_review_notes is not null and pg_catalog.length(p_review_notes) > 2000 then
    raise exception 'Review remarks cannot exceed 2000 characters' using errcode = '22023';
  end if;
  if p_decision = 'APPROVED'
     and (p_final_department_id is null
       or not exists (select 1 from public.departments where id = p_final_department_id)) then
    raise exception 'Select a valid final department before approving' using errcode = '22023';
  end if;

  select * into application
  from public.authority_applications
  where id = p_application_id
  for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if application.status <> 'PENDING' then
    raise exception 'Application is no longer pending' using errcode = '22023';
  end if;
  if application.applicant_id = auth.uid() then
    raise exception 'An applicant cannot review their own application'
      using errcode = '42501';
  end if;

  select * into applicant
  from public.profiles
  where id = application.applicant_id and role = 'CITIZEN' and is_active
  for update;
  if not found then
    raise exception 'Applicant is not an active Citizen' using errcode = '22023';
  end if;

  if p_decision = 'APPROVED' then
    perform pg_catalog.set_config('wardwatch.authority_application_id', application.id::text, true);
    update public.authority_applications
    set status = 'APPROVED',
        review_notes = pg_catalog.nullif(pg_catalog.btrim(p_review_notes), ''),
        approved_department_id = p_final_department_id,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
    where id = p_application_id
    returning * into application;
    update public.profiles
    set role = 'AUTHORITY', department_id = application.approved_department_id, updated_at = now()
    where id = application.applicant_id and role = 'CITIZEN';
    if not found then
      raise exception 'Authority promotion failed' using errcode = '22023';
    end if;
  else
    update public.authority_applications
    set status = p_decision,
        review_notes = pg_catalog.nullif(pg_catalog.btrim(p_review_notes), ''),
        approved_department_id = null,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
    where id = p_application_id
    returning * into application;
  end if;

  perform public.audit_event(
    'AUTHORITY_APPLICATION_' || p_decision,
    'authority_application',
    application.id,
    jsonb_build_object('applicant_id', application.applicant_id,
                       'requested_department_id', application.department_id,
                       'approved_department_id', application.approved_department_id,
                       'review_notes', application.review_notes)
  );
  perform public.notify_user(
    application.applicant_id,
    'Authority application ' || lower(p_decision),
    coalesce(application.review_notes,
      case p_decision
        when 'APPROVED' then 'Your Authority application was approved.'
        when 'REJECTED' then 'Your Authority application was rejected.'
        else 'Additional information was requested.'
      end),
    '/citizen/authority-application'
  );
  return application;
end
$$;

create table if not exists public.authority_application_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  applicant_id uuid not null,
  event text not null check (
    event in ('SUBMITTED', 'RESUBMITTED', 'APPROVED', 'REJECTED', 'NEEDS_INFORMATION', 'UPDATED')
  ),
  from_status text,
  to_status text not null,
  changed_by uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists authority_application_history_application_idx
  on public.authority_application_history(application_id, created_at desc, id desc);
create index if not exists authority_application_history_applicant_idx
  on public.authority_application_history(applicant_id, created_at desc);

create or replace function public.record_authority_application_history()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  history_event text;
begin
  if tg_op = 'INSERT' then
    history_event := 'SUBMITTED';
  elsif old.status is distinct from new.status then
    history_event := case
      when old.status in ('REJECTED', 'NEEDS_INFORMATION') and new.status = 'PENDING' then 'RESUBMITTED'
      when new.status in ('APPROVED', 'REJECTED', 'NEEDS_INFORMATION') then new.status
      else 'UPDATED'
    end;
  else
    history_event := 'UPDATED';
  end if;

  insert into public.authority_application_history(
    application_id, applicant_id, event, from_status, to_status, changed_by, details
  )
  values (
    new.id,
    new.applicant_id,
    history_event,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    auth.uid(),
    jsonb_build_object(
      'organization_name', new.organization_name,
      'designation', new.designation,
      'official_email', new.official_email,
      'contact_phone', new.contact_phone,
      'requested_department_id', new.department_id,
      'approved_department_id', new.approved_department_id,
      'ward_id', new.ward_id,
      'jurisdiction_description', new.jurisdiction_description,
      'justification', new.justification,
      'review_notes', new.review_notes,
      'reviewed_by', new.reviewed_by,
      'reviewed_at', new.reviewed_at
    )
  );
  return new;
end
$$;

drop trigger if exists authority_application_history_record on public.authority_applications;
create trigger authority_application_history_record
after insert or update on public.authority_applications
for each row execute function public.record_authority_application_history();

create table if not exists public.admin_appointment_history (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null,
  target_name text not null,
  action text not null check (action in ('ADMIN_APPOINTED', 'ADMIN_REVOKED')),
  actor_id uuid,
  actor_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists admin_appointment_history_created_idx
  on public.admin_appointment_history(created_at desc, id desc);
create index if not exists admin_appointment_history_target_idx
  on public.admin_appointment_history(target_id, created_at desc);

alter table public.authority_applications enable row level security;
alter table public.authority_application_history enable row level security;
alter table public.admin_appointment_history enable row level security;

drop policy if exists authority_applications_own on public.authority_applications;
create policy authority_applications_own on public.authority_applications
for select to authenticated
using (applicant_id = auth.uid());

drop policy if exists authority_applications_admin_read on public.authority_applications;
create policy authority_applications_admin_read on public.authority_applications
for select to authenticated
using (public.is_admin());

drop policy if exists authority_applications_insert on public.authority_applications;
drop policy if exists authority_applications_applicant_update on public.authority_applications;

drop policy if exists authority_application_history_read on public.authority_application_history;
create policy authority_application_history_read
on public.authority_application_history for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.authority_applications a
    where a.id = application_id and a.applicant_id = auth.uid()
  )
);

drop policy if exists admin_appointment_history_super_admin_read on public.admin_appointment_history;
create policy admin_appointment_history_super_admin_read
on public.admin_appointment_history for select to authenticated
using (public.is_super_admin());

revoke all on public.authority_applications from public, anon, authenticated;
revoke all on public.authority_applications from service_role;
grant select on public.authority_applications to authenticated;
revoke all on public.authority_application_history from public, anon, authenticated;
revoke all on public.authority_application_history from service_role;
grant select on public.authority_application_history to authenticated;
revoke all on public.admin_appointment_history from public, anon, authenticated;
revoke all on public.admin_appointment_history from service_role;
grant select on public.admin_appointment_history to authenticated;

create or replace function public.assert_admin()
returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
end
$$;

create or replace function public.appoint_admin(p_user_id uuid)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
  actor public.profiles;
begin
  if not public.is_super_admin() then
    raise exception 'Only Super Admin can appoint Admin accounts' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'A Super Admin cannot appoint itself as Admin' using errcode = '42501';
  end if;

  select * into actor from public.profiles where id = auth.uid() for share;
  select * into target
  from public.profiles
  where id = p_user_id and role = 'CITIZEN' and is_active
  for update;
  if not found then
    raise exception 'Target must be an existing active Citizen' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.authority_applications
    where applicant_id = p_user_id and status = 'PENDING'
  ) then
    raise exception 'Resolve the pending Authority application before Admin appointment'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.admin_target_id', p_user_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'APPOINT', true);
  update public.profiles
  set role = 'ADMIN', department_id = null, updated_at = now()
  where id = p_user_id and role = 'CITIZEN';
  if not found then
    raise exception 'Admin appointment failed' using errcode = '22023';
  end if;

  insert into public.admin_appointment_history(target_id, target_name, action, actor_id, actor_name)
  values (
    target.id,
    coalesce(nullif(btrim(target.full_name), ''), target.id::text),
    'ADMIN_APPOINTED',
    actor.id,
    coalesce(nullif(btrim(actor.full_name), ''), actor.id::text)
  );
  perform public.audit_event('ADMIN_APPOINTED', 'profile', p_user_id,
    jsonb_build_object('appointed_by', auth.uid()));
  perform public.notify_user(p_user_id, 'Administrator role granted',
    'Your account has been granted the Administrator role.', '/admin/dashboard');

  select * into target from public.profiles where id = p_user_id;
  return target;
end
$$;

create or replace function public.revoke_admin(p_user_id uuid)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
  actor public.profiles;
begin
  if not public.is_super_admin() then
    raise exception 'Only Super Admin can revoke Admin accounts' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Super Admin cannot revoke its own account through Admin revocation'
      using errcode = '42501';
  end if;

  select * into actor from public.profiles where id = auth.uid() for share;
  select * into target
  from public.profiles
  where id = p_user_id and role = 'ADMIN'
  for update;
  if not found then
    raise exception 'Target must be an active Admin' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.admin_target_id', p_user_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'REVOKE', true);
  update public.profiles
  set role = 'CITIZEN', department_id = null, updated_at = now()
  where id = p_user_id and role = 'ADMIN';
  if not found then
    raise exception 'Admin revocation failed' using errcode = '22023';
  end if;

  insert into public.admin_appointment_history(target_id, target_name, action, actor_id, actor_name)
  values (
    target.id,
    coalesce(nullif(btrim(target.full_name), ''), target.id::text),
    'ADMIN_REVOKED',
    actor.id,
    coalesce(nullif(btrim(actor.full_name), ''), actor.id::text)
  );
  perform public.audit_event('ADMIN_REVOKED', 'profile', p_user_id,
    jsonb_build_object('revoked_by', auth.uid()));
  perform public.notify_user(p_user_id, 'Administrator role revoked',
    'Your Administrator role has been revoked.', '/citizen/dashboard');

  select * into target from public.profiles where id = p_user_id;
  return target;
end
$$;

create or replace function public.prevent_last_super_admin_delete()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  super_admin_count bigint;
begin
  if old.role = 'SUPER_ADMIN' then
    perform pg_catalog.pg_advisory_xact_lock(20261128, 3);
    select count(*) into super_admin_count
    from public.profiles
    where role = 'SUPER_ADMIN';
    if super_admin_count <= 1 then
      raise exception 'The last Super Admin cannot be deleted' using errcode = '42501';
    end if;
  end if;
  return old;
end
$$;

drop trigger if exists profiles_prevent_last_super_admin_delete on public.profiles;
create trigger profiles_prevent_last_super_admin_delete
before delete on public.profiles
for each row execute function public.prevent_last_super_admin_delete();

revoke all on function public.record_authority_application_history()
  from public, anon, authenticated, service_role;
revoke all on function public.prevent_profile_role_change()
  from public, anon, authenticated, service_role;
revoke all on function public.submit_authority_application(
  text, text, text, text, uuid, uuid, text, text
) from public, anon, service_role;
revoke all on function public.resubmit_authority_application(
  uuid, text, text, text, text, uuid, uuid, text, text
) from public, anon, service_role;
revoke all on function public.review_authority_application(
  uuid, text, text, uuid
) from public, anon, service_role;
revoke all on function public.prevent_last_super_admin_delete()
  from public, anon, authenticated, service_role;
revoke all on function public.assert_admin()
  from public, anon, authenticated, service_role;
revoke all on function public.appoint_admin(uuid)
  from public, anon, service_role;
revoke all on function public.revoke_admin(uuid)
  from public, anon, service_role;
revoke all on function public.set_account_status(uuid, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_authority_application(
  text, text, text, text, uuid, uuid, text, text
) to authenticated;
grant execute on function public.resubmit_authority_application(
  uuid, text, text, text, text, uuid, uuid, text, text
) to authenticated;
grant execute on function public.review_authority_application(
  uuid, text, text, uuid
) to authenticated;
grant execute on function public.appoint_admin(uuid) to authenticated;
grant execute on function public.revoke_admin(uuid) to authenticated;

alter function public.record_authority_application_history()
  set search_path = pg_catalog, public;
alter function public.prevent_last_super_admin_delete()
  set search_path = pg_catalog, public;
alter function public.appoint_admin(uuid)
  set search_path = pg_catalog, public;
alter function public.revoke_admin(uuid)
  set search_path = pg_catalog, public;

commit;
