-- Aynı kart mesajı telefon tarafından farklı teslim kimlikleriyle iletilebilir.
-- Ham SMS'i burada saklamayız. İptal edilen harcamanın anahtarları da geçerlidir.
create table private.card_sms_keys (
  user_id uuid not null,
  event_key text not null,
  expense_id uuid not null references public.card_expenses(id) on delete cascade,
  primary key (user_id, event_key)
);
create index card_sms_keys_expense_idx on private.card_sms_keys(expense_id);
revoke all on private.card_sms_keys from public, anon, authenticated;

create function public.record_card_sms_delivery(
  p_card_id uuid, p_amount numeric, p_description text, p_spent_at timestamptz,
  p_category text, p_user_id uuid, p_source_event_id text, p_message_hash text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event_id text := nullif(btrim(p_source_event_id), '');
  k text;
  ids uuid[];
  expense public.card_expenses%rowtype;
  replay boolean;
begin
  if auth.role() is distinct from 'service_role' or p_user_id is null
     or event_id is null or length(event_id) > 200
     or p_message_hash is null or p_message_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Geçersiz kart SMS kimliği.';
  end if;

  -- Pano ve eski RPC ile aynı kilit alanı, tutarlı kilit sırası.
  for k in select distinct unnest(array[event_id, p_message_hash]) order by 1 loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
      p_user_id::text || '|sms|' || k, 0));
  end loop;

  select array_agg(id) into ids from (
    select e.id from public.card_expenses e where e.user_id = p_user_id
      and e.source = 'sms' and e.source_event_id in (event_id, p_message_hash)
    union
    select a.expense_id from private.card_sms_keys a where a.user_id = p_user_id
      and a.event_key in (event_id, p_message_hash)
  ) existing;

  replay := ids is not null;
  if replay then
    if cardinality(ids) <> 1 then raise exception 'Çakışan SMS kayıtları incelenmeli.'; end if;
    select * into strict expense from public.card_expenses
      where id = ids[1] and user_id = p_user_id and card_id = p_card_id;
    if expense.source_event_id is distinct from p_message_hash and exists (
      select 1 from private.card_sms_keys a where a.expense_id = expense.id
        and a.event_key = event_id
    ) and not exists (
      select 1 from private.card_sms_keys a where a.expense_id = expense.id
        and a.event_key = p_message_hash
    ) then raise exception 'Aynı SMS kimliği farklı mesajla kullanıldı.'; end if;
  else
    -- Pano da metin hash'ini kullanır. Plan ve taksit etkileri yalnız ilk yazımda.
    expense := public.record_sms_card_expense(p_card_id, p_amount, p_description,
      p_spent_at, p_category, p_user_id, p_message_hash);
  end if;
  insert into private.card_sms_keys(user_id, event_key, expense_id)
    values (p_user_id,event_id,expense.id), (p_user_id,p_message_hash,expense.id)
    on conflict do nothing;
  return jsonb_build_object('expense_id',expense.id,'replayed',replay);
end $$;
revoke all on function public.record_card_sms_delivery(uuid,numeric,text,timestamptz,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.record_card_sms_delivery(uuid,numeric,text,timestamptz,text,uuid,text,text) to service_role;
