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

-- Shared, atomic rate limits for public API endpoints. Only the server service role can call this.
create table if not exists public.api_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
grant all on public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count integer;
  window_start timestamptz;
begin
  if p_key is null or length(p_key) <> 64 or p_limit < 1
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit parameters';
  end if;

  insert into public.api_rate_limits (bucket_key, window_started_at, request_count, updated_at)
  values (p_key, now(), 1, now())
  on conflict (bucket_key) do update
    set request_count = case
          when public.api_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
          else public.api_rate_limits.request_count + 1
        end,
        window_started_at = case
          when public.api_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
          else public.api_rate_limits.window_started_at
        end,
        updated_at = now()
  returning request_count, window_started_at into current_count, window_start;

  -- Opportunistic cleanup prevents abandoned IP buckets accumulating indefinitely.
  if mod(abs(hashtext(p_key)::bigint), 100) = 0 then
    delete from public.api_rate_limits
    where window_started_at < now() - interval '1 day';
  end if;

  return current_count <= p_limit;
end;
$$;
revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
