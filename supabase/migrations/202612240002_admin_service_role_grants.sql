-- Explicit server-role privileges for the Owner Console's Supabase service client.
-- These grants do not weaken customer RLS policies; service_role is used only
-- by authenticated server routes after the Owner Console HMAC check.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.customer_enquiries to service_role;
