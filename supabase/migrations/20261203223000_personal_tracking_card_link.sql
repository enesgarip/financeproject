-- İsteğe bağlı ödenmiş ekstre takibi; finansal hareket oluşturmaz.
alter table public.personal_tracking_entries
  add column linked_card_id uuid references public.cards(id) deferrable initially deferred;
alter table public.personal_tracking_entries drop constraint personal_tracking_entries_amount_check;
alter table public.personal_tracking_entries add constraint personal_tracking_entries_amount_check
  check (amount <> 'NaN'::numeric and ((linked_card_id is null and amount > 0) or (linked_card_id is not null and amount >= 0)));

create function public.validate_personal_tracking_card()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.linked_card_id is not null and not exists (
    select 1 from public.cards c where c.id = new.linked_card_id
      and c.user_id = new.user_id and c.card_type = 'kredi_karti'
  ) then
    raise exception 'Takip için kendine ait bir kredi kartı seç.';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_personal_tracking_card() from public, anon, authenticated;
create trigger validate_personal_tracking_card
before insert or update on public.personal_tracking_entries
for each row execute function public.validate_personal_tracking_card();

-- 20261107120000 bu gövdeyi without_monthly_goals olarak adlandırdı.
-- Üstteki restore sarmalları korunur; kartlar alt gövde tarafından önce yüklenir.
create or replace function public.restore_user_finance_data_tx_without_monthly_goals(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_rows jsonb := p_payload->'tables'->'personal_tracking_entries';
  v_base_payload jsonb;
  v_result jsonb;
  v_count integer := 0;
begin
  if v_user_id is null then raise exception 'Oturum bulunamadı.'; end if;
  if coalesce(p_payload->>'schema', '') <> 'financeproject-v2' then
    raise exception 'Tanınmayan yedek şeması.';
  end if;
  if jsonb_typeof(p_payload->'tables') is distinct from 'object' then
    raise exception 'Yedek gövdesi (tables) eksik ya da nesne değil.';
  end if;
  if pg_catalog.pg_column_size(p_payload) > 32 * 1024 * 1024 then
    raise exception 'Yedek dosyası beklenmedik kadar büyük (32 MB sınırı).';
  end if;
  if v_rows is not null then
    if jsonb_typeof(v_rows) <> 'array' then
      raise exception 'personal_tracking_entries tablosunun satırları liste değil.';
    end if;
    if exists (select 1 from jsonb_array_elements(v_rows) r where jsonb_typeof(r) <> 'object') then
      raise exception 'Yedekte geçersiz takip kaydı var.';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_rows) r, jsonb_object_keys(r) k
      where k not in ('id', 'user_id', 'created_at', 'updated_at', 'person_name', 'amount', 'occurred_on', 'note', 'linked_card_id')
    ) then
      raise exception 'Takip kaydında tanınmayan kolon var.';
    end if;
    if exists (
      select 1 from jsonb_to_recordset(v_rows) as r(person_name text, amount numeric, occurred_on date, linked_card_id uuid)
      where r.person_name is null or btrim(r.person_name) = ''
        or r.amount is null or r.amount < 0 or (r.amount = 0 and r.linked_card_id is null) or r.amount = 'NaN'::numeric
        or r.occurred_on is null
    ) then
      raise exception 'Yedekte geçersiz takip kaydı var.';
    end if;
  end if;

  v_base_payload := jsonb_set(p_payload, '{tables}', coalesce(p_payload->'tables', '{}'::jsonb) - 'personal_tracking_entries');
  v_result := public.restore_user_finance_data_tx_without_personal_tracking(v_base_payload);

  if v_rows is not null and jsonb_array_length(v_rows) > 0 then
    insert into public.personal_tracking_entries (id, user_id, created_at, updated_at, person_name, amount, occurred_on, note, linked_card_id)
    select coalesce(r.id, gen_random_uuid()), v_user_id,
      coalesce(r.created_at, now()), coalesce(r.updated_at, now()),
      r.person_name, r.amount, r.occurred_on, r.note, r.linked_card_id
    from jsonb_to_recordset(v_rows) as r(
      id uuid, user_id uuid, created_at timestamptz, updated_at timestamptz,
      person_name text, amount numeric, occurred_on date, note text, linked_card_id uuid
    );
    get diagnostics v_count = row_count;
  end if;
  return jsonb_set(v_result, '{tables,personal_tracking_entries}', to_jsonb(v_count), true);
end;
$$;
