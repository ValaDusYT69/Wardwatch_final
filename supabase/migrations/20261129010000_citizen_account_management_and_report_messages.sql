begin;

create table if not exists public.account_status_history (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null,
  target_name text not null,
  previous_is_active boolean not null,
  is_active boolean not null,
  reason text,
  actor_id uuid,
  actor_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists account_status_history_target_idx
  on public.account_status_history(target_id, created_at desc, id desc);

alter table public.account_status_history enable row level security;

drop policy if exists account_status_history_read on public.account_status_history;
create policy account_status_history_read
on public.account_status_history for select to authenticated
using (public.is_admin() or target_id = auth.uid());

revoke all on public.account_status_history from public, anon, authenticated, service_role;
grant select on public.account_status_history to authenticated;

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
    if pg_catalog.current_setting('wardwatch.account_status_target_id', true) <> new.id::text then
      raise exception 'Only a guarded account status operation may change account status'
        using errcode = '42501';
    end if;
    if public.is_super_admin() then
      return new;
    end if;
    if public.is_admin()
       and old.role = 'CITIZEN'
       and new.role = 'CITIZEN' then
      return new;
    end if;
    raise exception 'Only administrators may change Citizen account status'
      using errcode = '42501';
  end if;

  return new;
end
$$;

create or replace function public.record_account_status_history()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target_name text;
  actor_name text;
  reason text;
begin
  if old.is_active is not distinct from new.is_active then
    return new;
  end if;

  select coalesce(nullif(pg_catalog.btrim(p.full_name), ''), p.id::text)
  into target_name
  from public.profiles p
  where p.id = new.id;

  select coalesce(nullif(pg_catalog.btrim(p.full_name), ''), p.id::text)
  into actor_name
  from public.profiles p
  where p.id = auth.uid();

  reason := pg_catalog.nullif(
    pg_catalog.btrim(pg_catalog.current_setting('wardwatch.account_status_reason', true)),
    ''
  );

  insert into public.account_status_history(
    target_id, target_name, previous_is_active, is_active, reason, actor_id, actor_name
  )
  values (
    new.id,
    coalesce(target_name, new.id::text),
    old.is_active,
    new.is_active,
    reason,
    auth.uid(),
    coalesce(actor_name, 'Database operator')
  );

  perform public.audit_event(
    case new.is_active when true then 'CITIZEN_ACCOUNT_REACTIVATED' else 'CITIZEN_ACCOUNT_SUSPENDED' end,
    'profile',
    new.id,
    jsonb_build_object('reason', reason, 'changed_by', auth.uid())
  );
  perform public.notify_user(
    new.id,
    case new.is_active when true then 'Account reactivated' else 'Account suspended' end,
    coalesce(reason, 'Your account status was changed by an administrator.'),
    '/citizen/dashboard'
  );
  return new;
end
$$;

drop trigger if exists profiles_account_status_history on public.profiles;
create trigger profiles_account_status_history
after update of is_active on public.profiles
for each row execute function public.record_account_status_history();

create or replace function public.admin_set_citizen_status(
  p_user_id uuid,
  p_is_active boolean,
  p_reason text
)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
begin
  perform public.assert_admin();

  if p_is_active is null
     or p_reason is null
     or pg_catalog.length(pg_catalog.btrim(p_reason)) not between 10 and 1000 then
    raise exception 'Provide a reason of 10 to 1000 characters'
      using errcode = '22023';
  end if;

  select * into target
  from public.profiles
  where id = p_user_id
  for update;
  if not found or target.role <> 'CITIZEN' then
    raise exception 'Only Citizen accounts can be managed here'
      using errcode = '42501';
  end if;
  if target.is_active = p_is_active then
    raise exception 'Citizen account already has the requested status'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.account_status_target_id', p_user_id::text, true);
  perform pg_catalog.set_config('wardwatch.account_status_reason', pg_catalog.btrim(p_reason), true);
  update public.profiles
  set is_active = p_is_active, updated_at = now()
  where id = p_user_id and role = 'CITIZEN'
  returning * into target;
  if not found then
    raise exception 'Citizen account status update failed' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.account_status_target_id', '', true);
  perform pg_catalog.set_config('wardwatch.account_status_reason', '', true);
  return target;
end
$$;

create table if not exists public.report_messages (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  sender_name text not null,
  sender_role public.user_role not null,
  body text not null check (pg_catalog.length(pg_catalog.btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists report_messages_report_created_idx
  on public.report_messages(report_id, created_at, id);

alter table public.report_messages enable row level security;

drop policy if exists report_messages_read on public.report_messages;
create policy report_messages_read
on public.report_messages for select to authenticated
using (
  (
    public.is_admin()
    or exists (
      select 1 from public.reports r
      where r.id = report_messages.report_id
        and r.citizen_id = auth.uid()
        and public.is_active_profile()
    )
    or exists (
      select 1
      from public.assignments a
      join public.profiles p on p.id = a.authority_id
      where a.report_id = report_messages.report_id
        and a.authority_id = auth.uid()
        and p.role = 'AUTHORITY'
        and p.is_active
    )
  )
);

drop policy if exists report_messages_insert on public.report_messages;
create policy report_messages_insert
on public.report_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and pg_catalog.length(pg_catalog.btrim(body)) between 1 and 4000
  and (
    public.is_admin()
    or exists (
      select 1 from public.reports r
      where r.id = report_messages.report_id
        and r.citizen_id = auth.uid()
        and public.is_active_profile()
    )
    or exists (
      select 1
      from public.assignments a
      join public.profiles p on p.id = a.authority_id
      where a.report_id = report_messages.report_id
        and a.authority_id = auth.uid()
        and p.role = 'AUTHORITY'
        and p.is_active
    )
  )
);

revoke all on public.report_messages from public, anon, authenticated, service_role;
grant select, insert on public.report_messages to authenticated;

create or replace function public.prepare_report_message()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  sender public.profiles;
begin
  if new.sender_id <> auth.uid() then
    raise exception 'Message sender must match the authenticated user'
      using errcode = '42501';
  end if;

  select * into sender
  from public.profiles
  where id = auth.uid() and is_active
  for share;
  if not found then
    raise exception 'An active profile is required to send messages'
      using errcode = '42501';
  end if;
  new.sender_name := coalesce(nullif(pg_catalog.btrim(sender.full_name), ''), 'WardWatch user');
  new.sender_role := sender.role;
  new.created_at := now();
  return new;
end
$$;

drop trigger if exists report_messages_prepare on public.report_messages;
create trigger report_messages_prepare
before insert on public.report_messages
for each row execute function public.prepare_report_message();

create or replace function public.notify_report_message_participants()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  report public.reports;
  recipient record;
  href text;
begin
  select * into report
  from public.reports
  where id = new.report_id;

  for recipient in
    select distinct participant.id, participant.role
    from (
      select r.citizen_id as id, 'CITIZEN'::public.user_role as role
      from public.reports r
      where r.id = new.report_id
      union
      select a.authority_id, 'AUTHORITY'::public.user_role
      from public.assignments a
      join public.profiles p on p.id = a.authority_id
      where a.report_id = new.report_id
        and p.role = 'AUTHORITY'
        and p.is_active
      union
      select p.id, p.role
      from public.profiles p
      where p.role in ('ADMIN', 'SUPER_ADMIN')
        and p.is_active
        and new.sender_role <> 'ADMIN'
        and new.sender_role <> 'SUPER_ADMIN'
    ) participant
    where participant.id <> new.sender_id
  loop
    href := case recipient.role
      when 'CITIZEN' then '/citizen/reports/' || new.report_id
      when 'AUTHORITY' then (
        select '/authority/tasks/' || a.id
        from public.assignments a
        where a.report_id = new.report_id
          and a.authority_id = recipient.id
        limit 1
      )
      else '/admin/reports/' || new.report_id
    end;
    perform public.notify_user(
      recipient.id,
      'New report message',
      'A new message was added to report ' || report.reference_number || '.',
      href
    );
  end loop;

  perform public.audit_event(
    'REPORT_MESSAGE_SENT',
    'report_message',
    new.id,
    jsonb_build_object('report_id', new.report_id, 'sender_role', new.sender_role)
  );
  return new;
end
$$;

drop trigger if exists report_messages_notify on public.report_messages;
create trigger report_messages_notify
after insert on public.report_messages
for each row execute function public.notify_report_message_participants();

revoke all on function public.record_account_status_history()
  from public, anon, authenticated, service_role;
revoke all on function public.admin_set_citizen_status(uuid, boolean, text)
  from public, anon, service_role;
grant execute on function public.admin_set_citizen_status(uuid, boolean, text)
  to authenticated;
revoke all on function public.prepare_report_message()
  from public, anon, authenticated, service_role;
revoke all on function public.notify_report_message_participants()
  from public, anon, authenticated, service_role;

alter function public.prevent_profile_role_change()
  set search_path = pg_catalog, public;
alter function public.record_account_status_history()
  set search_path = pg_catalog, public;
alter function public.admin_set_citizen_status(uuid, boolean, text)
  set search_path = pg_catalog, public;
alter function public.prepare_report_message()
  set search_path = pg_catalog, public;
alter function public.notify_report_message_participants()
  set search_path = pg_catalog, public;

commit;
