begin;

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
        review_notes = NULLIF(pg_catalog.btrim(p_review_notes), ''),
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
        review_notes = NULLIF(pg_catalog.btrim(p_review_notes), ''),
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

commit;
