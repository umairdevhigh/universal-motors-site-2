-- Universal Motors customer/dealer portal schema.
-- Apply in the Supabase SQL editor. Public signup can only create customer/dealer roles.
create extension if not exists pgcrypto;
create extension if not exists citext;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer','dealer','admin')),
  username citext not null unique,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  country text not null default '',
  city text not null default '',
  address text not null default '',
  preferred_contact text not null default 'email' check (preferred_contact in ('email','phone','whatsapp')),
  dealer_business_name text not null default '',
  dealer_owner_name text not null default '',
  dealer_website text not null default '',
  dealer_registration_number text not null default '',
  dealer_verification_status text not null default 'not_submitted'
    check (dealer_verification_status in ('not_submitted','pending','verified','changes_required','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_portal_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

create or replace function public.handle_new_portal_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  requested_role text;
  requested_username text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data->>'role', 'customer'));
  if requested_role not in ('customer','dealer') then requested_role := 'customer'; end if;
  requested_username := lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
  if requested_username !~ '^[a-z0-9_]{3,24}$' then
    requested_username := 'user_' || substr(replace(new.id::text,'-',''),1,12);
  end if;
  insert into public.profiles (id, role, username, email, full_name)
  values (new.id, requested_role, requested_username, coalesce(new.raw_user_meta_data->>'contact_email',''), coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_portal on auth.users;
create trigger on_auth_user_created_portal
  after insert on auth.users for each row execute procedure public.handle_new_portal_user();

create or replace function public.protect_profile_role()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_portal_admin() then
    raise exception 'Role changes are restricted to administrators';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists protect_portal_profile_role on public.profiles;
create trigger protect_portal_profile_role before update on public.profiles
for each row execute procedure public.protect_profile_role();

create table if not exists public.dealer_submissions (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.profiles(id) on delete cascade,
  stock_id text,
  title text not null,
  vehicle_type text not null check (vehicle_type in ('cars','buses','trucks','machinery')),
  listing_data jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft','pending_review','changes_required','approved','rejected')),
  admin_note text not null default '',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portal_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  submission_id uuid references public.dealer_submissions(id) on delete cascade,
  purchase_id uuid,
  document_type text not null check (document_type in
    ('dealer_registration','ownership_proof','authority_to_sell','inspection_report','vehicle_photo','customer_cap','purchase_document','other')),
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  stock_id text,
  vehicle_title text not null,
  purchase_reference text not null unique,
  purchase_status text not null default 'pending'
    check (purchase_status in ('pending','confirmed','processing','shipped','delivered','cancelled')),
  shipping_status text not null default 'not_started'
    check (shipping_status in ('not_started','booking_confirmed','in_transit','at_port','customs','ready_for_collection','delivered')),
  shipping_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portal_documents
  add constraint portal_documents_purchase_fk foreign key (purchase_id)
  references public.purchases(id) on delete cascade;

create table if not exists public.shipping_events (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  status text not null,
  location text not null default '',
  details text not null default '',
  occurred_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_saved_vehicles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  stock_id text not null,
  vehicle_title text not null,
  vehicle_url text not null default '',
  created_at timestamptz not null default now(),
  unique(customer_id, stock_id)
);

create table if not exists public.customer_enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  stock_id text,
  vehicle_title text not null,
  message text not null default '',
  status text not null default 'submitted'
    check (status in ('submitted','reviewing','responded','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portal_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists dealer_submissions_owner_idx on public.dealer_submissions(dealer_id, created_at desc);
create index if not exists dealer_submissions_status_idx on public.dealer_submissions(status, created_at desc);
create index if not exists purchases_customer_idx on public.purchases(customer_id, created_at desc);
create index if not exists enquiries_customer_idx on public.customer_enquiries(customer_id, created_at desc);
create index if not exists shipping_events_purchase_idx on public.shipping_events(purchase_id, occurred_at desc);
create index if not exists portal_documents_owner_idx on public.portal_documents(owner_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.dealer_submissions enable row level security;
alter table public.portal_documents enable row level security;
alter table public.purchases enable row level security;
alter table public.shipping_events enable row level security;
alter table public.customer_enquiries enable row level security;
alter table public.customer_saved_vehicles enable row level security;
alter table public.portal_audit_log enable row level security;

drop policy if exists "profile owner or admin read" on public.profiles;
create policy "profile owner or admin read" on public.profiles for select
using (id = auth.uid() or public.is_portal_admin());
drop policy if exists "profile owner update safe fields" on public.profiles;
create policy "profile owner update safe fields" on public.profiles for update
using (id = auth.uid() or public.is_portal_admin())
with check (id = auth.uid() or public.is_portal_admin());

drop policy if exists "dealer owns submissions" on public.dealer_submissions;
create policy "dealer owns submissions" on public.dealer_submissions for select
using (dealer_id = auth.uid() or public.is_portal_admin());
drop policy if exists "dealer creates own draft" on public.dealer_submissions;
create policy "dealer creates own draft" on public.dealer_submissions for insert
with check (dealer_id = auth.uid() and status = 'draft' and exists
  (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'dealer'));
drop policy if exists "dealer updates own unapproved submissions" on public.dealer_submissions;
create policy "dealer updates own unapproved submissions" on public.dealer_submissions for update
using (dealer_id = auth.uid() and status in ('draft','changes_required'))
with check (dealer_id = auth.uid() and status in ('draft','changes_required','pending_review'));
drop policy if exists "admin manages submissions" on public.dealer_submissions;
create policy "admin manages submissions" on public.dealer_submissions for all
using (public.is_portal_admin()) with check (public.is_portal_admin());

drop policy if exists "documents owner or admin" on public.portal_documents;
create policy "documents owner or admin" on public.portal_documents for select
using (owner_id = auth.uid() or public.is_portal_admin());
drop policy if exists "owner uploads own documents" on public.portal_documents;
create policy "owner uploads own documents" on public.portal_documents for insert
with check (owner_id = auth.uid());
drop policy if exists "admin manages documents" on public.portal_documents;
create policy "admin manages documents" on public.portal_documents for all
using (public.is_portal_admin()) with check (public.is_portal_admin());

drop policy if exists "customer sees own purchases" on public.purchases;
create policy "customer sees own purchases" on public.purchases for select
using (customer_id = auth.uid() or public.is_portal_admin());
drop policy if exists "admin manages purchases" on public.purchases;
create policy "admin manages purchases" on public.purchases for all
using (public.is_portal_admin()) with check (public.is_portal_admin());

drop policy if exists "customer sees own shipping events" on public.shipping_events;
create policy "customer sees own shipping events" on public.shipping_events for select
using (public.is_portal_admin() or exists
  (select 1 from public.purchases p where p.id = purchase_id and p.customer_id = auth.uid()));
drop policy if exists "admin manages shipping events" on public.shipping_events;
create policy "admin manages shipping events" on public.shipping_events for all
using (public.is_portal_admin()) with check (public.is_portal_admin());

drop policy if exists "customer manages own saved vehicles" on public.customer_saved_vehicles;
create policy "customer manages own saved vehicles" on public.customer_saved_vehicles for all
using (customer_id = auth.uid() or public.is_portal_admin())
with check (customer_id = auth.uid() or public.is_portal_admin());

drop policy if exists "customer sees own enquiries" on public.customer_enquiries;
create policy "customer sees own enquiries" on public.customer_enquiries for select
using (customer_id = auth.uid() or public.is_portal_admin());
drop policy if exists "customer creates own enquiries" on public.customer_enquiries;
create policy "customer creates own enquiries" on public.customer_enquiries for insert
with check (customer_id = auth.uid());
drop policy if exists "admin manages enquiries" on public.customer_enquiries;
create policy "admin manages enquiries" on public.customer_enquiries for all
using (public.is_portal_admin()) with check (public.is_portal_admin());

drop policy if exists "admin reads audit log" on public.portal_audit_log;
create policy "admin reads audit log" on public.portal_audit_log for select using (public.is_portal_admin());
drop policy if exists "admin writes audit log" on public.portal_audit_log;
create policy "admin writes audit log" on public.portal_audit_log for insert with check (public.is_portal_admin());

-- Create this private bucket once. Object keys must begin with the authenticated user's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portal-private','portal-private',false,52428800,
  array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "portal users read own private files" on storage.objects;
create policy "portal users read own private files" on storage.objects for select
using (bucket_id = 'portal-private' and
  (public.is_portal_admin() or (storage.foldername(name))[1] = auth.uid()::text));
drop policy if exists "portal users upload own private files" on storage.objects;
create policy "portal users upload own private files" on storage.objects for insert
with check (bucket_id = 'portal-private' and (public.is_portal_admin() or (storage.foldername(name))[1] = auth.uid()::text));
drop policy if exists "portal users update own private files" on storage.objects;
create policy "portal users update own private files" on storage.objects for update
using (bucket_id = 'portal-private' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'portal-private' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "portal users delete own private files" on storage.objects;
create policy "portal users delete own private files" on storage.objects for delete
using (bucket_id = 'portal-private' and (storage.foldername(name))[1] = auth.uid()::text);

-- Explicit table privileges for authenticated portal users.
-- These grants do not bypass row-level security; the policies above remain authoritative.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.dealer_submissions to authenticated;
grant select, insert, update, delete on public.portal_documents to authenticated;
grant select, insert, update, delete on public.purchases to authenticated;
grant select, insert, update, delete on public.shipping_events to authenticated;
grant select, insert, update, delete on public.customer_enquiries to authenticated;
grant select, insert, update, delete on public.customer_saved_vehicles to authenticated;
grant select, insert on public.portal_audit_log to authenticated;

-- Promote the first trusted administrator manually after signup:
-- update public.profiles set role = 'admin' where id = '<AUTH_USER_UUID>';
-- Never expose this update through public signup or a client-side form.
