-- Dealers may submit listing details, but only a Portal Admin may assign or change a Stock ID.
create or replace function public.protect_dealer_submission_stock_id()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not public.is_portal_admin() then
    if tg_op = 'INSERT' then
      new.stock_id := null;
      new.listing_data := coalesce(new.listing_data, '{}'::jsonb) - 'stock_id';
    else
      new.stock_id := old.stock_id;
      if old.stock_id is null then
        new.listing_data := coalesce(new.listing_data, '{}'::jsonb) - 'stock_id';
      else
        new.listing_data := jsonb_set(
          coalesce(new.listing_data, '{}'::jsonb),
          '{stock_id}',
          to_jsonb(old.stock_id),
          true
        );
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_dealer_submission_stock_id on public.dealer_submissions;
create trigger protect_dealer_submission_stock_id
before insert or update on public.dealer_submissions
for each row execute function public.protect_dealer_submission_stock_id();
