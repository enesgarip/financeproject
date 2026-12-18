-- İki eski bildirim, ilkine bağlı bir talimat ve yalnız ilk kopyanın iptali.
begin;
insert into public.cards(id,user_id,bank_name,card_name,card_type,credit_limit,statement_day,due_day)
values ('c5000000-0000-4000-8000-000000000001','11111111-1111-1111-1111-111111111111','Test','Çift şablon','kredi_karti',50000,25,10);
insert into public.payments(id,user_id,title,category,amount,amount_status,due_date,status,payment_method,recurrence,recurrence_day,auto_source_card_id)
values ('a5000000-0000-4000-8000-000000000001','11111111-1111-1111-1111-111111111111','TEST PLAN','Fatura',250,'estimated','2026-11-08','bekliyor','bank_auto','monthly',8,'c5000000-0000-4000-8000-000000000001');

do $$
declare
  u uuid := '11111111-1111-1111-1111-111111111111';
  c uuid := 'c5000000-0000-4000-8000-000000000001';
  p uuid := 'a5000000-0000-4000-8000-000000000001';
  sms text;
  e uuid;
  original uuid;
begin
  foreach sms in array array[
    '123456******4321 kartinizla 08.10.2026 09:01:15 tarihinde TEST PLAN isyerinden yapilan 250.0 TRY tutarindaki islem',
    '08.10.2026 09:01:15 tarihinde 4321 ile biten kartinizla, TEST PLAN firmasindan, 250,0 TL islem yapilmistir.'
  ] loop
    insert into public.sms_log(user_id,sms_type,status,amount,raw_sms) values(u,'card_expense','success',250,sms);
    perform set_config('request.jwt.claims','{"role":"service_role"}',true);
    e := (public.record_sms_card_expense(c,250,'TEST PLAN','2026-10-08 09:01:15+03','Fatura',u,encode(sha256(convert_to(sms,'UTF8')),'hex'))).id;
    original := coalesce(original,e);
  end loop;
  insert into public.transaction_history(user_id,type,title,source_table,source_id,amount,occurred_at,payment_due_date,matched_card_expense_id)
    values(u,'payment','TEST PLAN banka kaydıyla eşlendi','payments',p,250,'2026-10-08 12:00+03','2026-10-08',original);
  perform set_config('request.jwt.claims','{"role":"authenticated","sub":"11111111-1111-1111-1111-111111111111"}',true);
  perform public.cancel_card_provision(original);
end $$;

set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"11111111-1111-1111-1111-111111111111"}';
do $$
declare
  c uuid := 'c5000000-0000-4000-8000-000000000001';
  p uuid := 'a5000000-0000-4000-8000-000000000001';
  snapshot jsonb := public.fetch_finance_snapshot('2026-10-01','2026-10-01',120);
  linked uuid;
begin
  select (item->>'matched_card_expense_id')::uuid into strict linked
    from jsonb_array_elements(snapshot->'transaction_history') item where item->>'source_id'=p::text;
  if not exists(select 1 from public.card_expenses where card_id=c and status='provision' and id=linked)
    then raise exception 'Etkin kopya bulunamadı'; end if;
  if not exists(select 1 from public.transaction_history h join public.card_expenses x on x.id=h.matched_card_expense_id
    where h.source_id=p and x.status='cancelled')
    or not exists(select 1 from public.cards where id=c and debt_amount=250 and provision_amount=250)
    or not exists(select 1 from public.payments where id=p and due_date='2026-11-08')
    then raise exception 'Geçmiş, borç veya vade değişti'; end if;
end $$;
reset role;
-- SMS kanıtı yoksa yalnız benzer tutar ve satıcıyla eşleşme yapılamaz.
delete from public.sms_log where user_id='11111111-1111-1111-1111-111111111111' and raw_sms like '123456******4321 kartinizla 08.10.2026%';
do $$ begin
  if exists(select 1 from private.payment_sms_evidence v join public.transaction_history h on h.id=v.history_id
    where h.source_id='a5000000-0000-4000-8000-000000000001') then raise exception 'Kanıtsız eşleşme'; end if;
end $$;
-- SMS kanıtı eksik. Sabit tutar tek başına yetmez, ikinci provizyon kesinleşmeli.
update public.payments set match_amount=250 where id='a5000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  c uuid := 'c5000000-0000-4000-8000-000000000001';
  p uuid := 'a5000000-0000-4000-8000-000000000001';
  live uuid;
  linked uuid;
begin
  select id into strict live from public.card_expenses where card_id=c and status='provision';
  if exists(select 1 from private.payment_sms_evidence where expense_id=live)
    then raise exception 'Bekleyen provizyon kanıtsız eşleşti'; end if;
  perform public.post_card_provision(live);
  select (item->>'matched_card_expense_id')::uuid into strict linked
    from jsonb_array_elements(public.fetch_finance_snapshot('2026-10-01','2026-10-01',120)->'transaction_history') item
    where item->>'source_id'=p::text;
  if linked is distinct from live or not exists(
    select 1 from public.cards where id=c and debt_amount=250 and provision_amount=0)
    then raise exception 'Sabit talimatın kesinleşen kopyası doğrulanamadı'; end if;
end $$;
reset role;
update public.payments set match_amount=251 where id='a5000000-0000-4000-8000-000000000001';
do $$ begin
  if exists(select 1 from private.payment_sms_evidence v join public.transaction_history h on h.id=v.history_id
    where h.source_id='a5000000-0000-4000-8000-000000000001') then raise exception 'Farklı tutar eşleşti'; end if;
end $$;
rollback;
