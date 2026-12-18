begin;
insert into public.cards (id,user_id,bank_name,card_name,card_type,credit_limit,statement_day,due_day)
values ('c2000000-0000-4000-8000-000000000001','11111111-1111-1111-1111-111111111111','Test','Çift SMS','kredi_karti',50000,25,10);

set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
do $$
declare
  c uuid := 'c2000000-0000-4000-8000-000000000001';
  u uuid := '11111111-1111-1111-1111-111111111111';
  first_result jsonb;
  retry jsonb;
begin
  first_result := public.record_card_sms_delivery(c,120,'MARKET',now(),'Market',u,'phone-1',repeat('a',64));
  retry := public.record_card_sms_delivery(c,120,'MARKET',now(),'Market',u,'phone-2',repeat('a',64));
  if first_result->>'replayed' <> 'false' or retry->>'replayed' <> 'true'
    or first_result->>'expense_id' <> retry->>'expense_id' then raise exception 'Teslim tekrarı'; end if;
  perform public.record_card_sms_delivery(c,120,'MARKET',now(),'Market',u,repeat('a',64),repeat('a',64));
  begin
    perform public.record_card_sms_delivery(c,120,'MARKET',now(),'Market',u,'phone-1',repeat('d',64));
    raise exception 'Çakışan teslim kimliği kabul edildi';
  exception when raise_exception then
    if sqlerrm <> 'Aynı SMS kimliği farklı mesajla kullanıldı.' then raise; end if;
  end;
  if not exists(select 1 from public.cards where id=c and debt_amount=120 and provision_amount=120)
    then raise exception 'Borç veya provizyon iki kez arttı'; end if;
end $$;

set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"11111111-1111-1111-1111-111111111111"}';
select public.cancel_card_provision((select id from public.card_expenses
  where card_id='c2000000-0000-4000-8000-000000000001'));

set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
do $$
declare
  c uuid := 'c2000000-0000-4000-8000-000000000001';
  u uuid := '11111111-1111-1111-1111-111111111111';
begin
  perform public.record_card_sms_delivery(c,120,'MARKET',now(),'Market',u,'phone-3',repeat('a',64));
  if not exists(select 1 from public.cards where id=c and debt_amount=0 and provision_amount=0)
    then raise exception 'İptal edilen provizyon yeniden açıldı'; end if;
  perform public.record_card_sms_delivery(c,120,'MARKET',now()+interval '1 second','Market',u,'phone-4',repeat('b',64));
  if (select count(*) from public.card_expenses where card_id=c) <> 2 or
     not exists(select 1 from public.cards where id=c and debt_amount=120 and provision_amount=120)
    then raise exception 'Ayrı harcama kayboldu'; end if;
end $$;
-- Daha önce pano veya eski SMS yolu aynı metni kaydetmiş olabilir.
do $$
declare
  c uuid := 'c2000000-0000-4000-8000-000000000001';
  u uuid := '11111111-1111-1111-1111-111111111111';
  prior uuid;
  delivery jsonb;
begin
  prior := (public.record_sms_card_expense(c,42,'KAFE',now(),'Market',u,repeat('e',64))).id;
  delivery := public.record_card_sms_delivery(c,42,'KAFE',now(),'Market',u,'device-5',repeat('e',64));
  if (delivery->>'expense_id')::uuid is distinct from prior or (delivery->>'replayed') is distinct from 'true'
    then raise exception 'Önceki SMS kaydı tanınmadı'; end if;
  if has_function_privilege('authenticated',
    'public.record_card_sms_delivery(uuid,numeric,text,timestamptz,text,uuid,text,text)','EXECUTE')
    then raise exception 'Servis dışı erişim'; end if;
end $$;
rollback;
