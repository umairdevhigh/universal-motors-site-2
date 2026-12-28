-- Security hardening for Universal Motors portal.
-- Apply after 202612220001_portal_schema.sql.

create or replace function public.guard_portal_profile_security_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The service_role is trusted only for server-side provisioning; browser JWTs cannot claim it.
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_portal_admin() then
    if new.role is distinct from old.role then
      raise exception 'Role changes are restricted to administrators';
    end if;
    if new.dealer_verification_status is distinct from old.dealer_verification_status then
      raise exception 'Dealer verification can only be changed by administrators';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_portal_profile_role on public.profiles;
drop trigger if exists guard_portal_profile_security_fields on public.profiles;
create trigger guard_portal_profile_security_fields
before update on public.profiles
for each row execute procedure public.guard_portal_profile_security_fields();

create or replace function public.guard_dealer_submission_review_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_portal_admin() then
    if new.admin_note is distinct from old.admin_note
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Submission review metadata is administrator-only';
    end if;

    if new.status is distinct from old.status then
      if old.status not in ('draft', 'changes_required')
         or new.status not in ('pending_review', 'draft', 'changes_required') then
        raise exception 'Dealers may only submit or edit their own unapproved listings';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_dealer_submission_review_fields on public.dealer_submissions;
create trigger guard_dealer_submission_review_fields
before update on public.dealer_submissions
for each row execute procedure public.guard_dealer_submission_review_fields();

create or replace function public.guard_portal_document_relationships()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  linked_owner uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_portal_admin() then
    if new.submission_id is not null then
      select dealer_id into linked_owner
      from public.dealer_submissions where id = new.submission_id;
      if linked_owner is null or linked_owner <> new.owner_id or new.owner_id <> auth.uid() then
        raise exception 'Document submission must belong to the authenticated owner';
      end if;
    end if;

    if new.purchase_id is not null then
      select customer_id into linked_owner
      from public.purchases where id = new.purchase_id;
      if linked_owner is null or linked_owner <> new.owner_id or new.owner_id <> auth.uid() then
        raise exception 'Document purchase must belong to the authenticated owner';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_portal_document_relationships on public.portal_documents;
create trigger guard_portal_document_relationships
before insert or update on public.portal_documents
for each row execute procedure public.guard_portal_document_relationships();

-- Explicitly retain the intended RLS boundary on sensitive tables.
alter table public.profiles enable row level security;
alter table public.dealer_submissions enable row level security;
alter table public.portal_documents enable row level security;
