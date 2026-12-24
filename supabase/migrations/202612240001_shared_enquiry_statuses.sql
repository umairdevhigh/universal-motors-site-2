-- Allow the shared six-stage sales pipeline in Portal and Main Admin.
-- Existing legacy values are retained and normalized by the UI until changed.
alter table public.customer_enquiries
  alter column status set default 'new';

alter table public.customer_enquiries
  drop constraint if exists customer_enquiries_status_check;

alter table public.customer_enquiries
  add constraint customer_enquiries_status_check
  check (status in ('new','contacted','quoted','negotiation','converted','lost','submitted','reviewing','responded','closed'));
