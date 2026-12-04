-- Açıklayıcı etiket miktarı/değeri ve değerleme geçmişini değiştirmez.
begin;
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
do $$
declare v_id uuid; v_events bigint; v_label text;
begin
  insert into public.assets (user_id, name, category, amount, unit, estimated_value_try, auto_valued)
  values ('11111111-1111-1111-1111-111111111111', 'Etiket testi', 'Nakit', 1, 'TRY', 1000, false) returning id into v_id;
  if (select usage_label from public.assets where id=v_id) is not null then raise exception 'Eski/yeni kayıt varsayılanı NULL olmalı'; end if;
  select count(*) into v_events from public.asset_value_events where asset_id=v_id;
  foreach v_label in array array['spendable','emergency','long_term',null] loop
    update public.assets set usage_label=v_label where id=v_id;
    if not exists (select 1 from public.assets where id=v_id and usage_label is not distinct from v_label and amount=1 and estimated_value_try=1000) then raise exception 'Etiket güncellemesi finansal alanları değiştirdi'; end if;
  end loop;
  if (select count(*) from public.asset_value_events where asset_id=v_id) <> v_events then raise exception 'Etiket değerleme olayı üretmemeli'; end if;
  begin
    update public.assets set usage_label='invalid' where id=v_id;
    raise exception 'Geçersiz etiket kabul edildi';
  exception when check_violation then null;
  end;
end $$;
rollback;
