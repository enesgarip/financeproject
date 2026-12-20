begin;
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
do $$
declare
  card uuid;
  cut_day date := date_trunc('month',current_date-13)::date+12;
  first_rows jsonb := jsonb_build_array(jsonb_build_object('kind','expense','amount',100,'spentAt',cut_day,
    'installmentCount',1,'description','Market','category','Market','sourceEventId','v1'));
  next_rows jsonb := jsonb_build_array(jsonb_build_object('kind','expense','amount',200,'spentAt',cut_day,
    'installmentCount',1,'description','Market','category','Market','sourceEventId','v2'));
  latest bigint;
  bank uuid;
  archive_id uuid;
begin
  perform set_config('app.today',(cut_day+4)::text,true);
  insert into public.cards(user_id,bank_name,card_name,card_type,credit_limit,statement_day,due_day)
    values(auth.uid(),'Test','Test','kredi_karti',50000,14,24) returning id into card;
  perform public.save_statement_version(card,cut_day,cut_day+10,100,first_rows);
  perform public.save_statement_version(card,cut_day,cut_day+10,100,first_rows);
  if (select count(*) from public.list_statement_versions(card))<>1 then raise exception 'retry'; end if;
  if exists(select from public.list_statement_versions(card) where restore_amount is not null) then raise exception 'initial'; end if;
  perform public.save_statement_version(card,cut_day,cut_day+10,200,next_rows);
  select version_id::bigint into strict latest from public.list_statement_versions(card) where restore_amount=100;
  perform public.restore_statement_version(card,latest);
  if (select debt_amount from public.cards where id=card) is distinct from 100 or
     (select count(*) from public.list_statement_versions(card))<>3 then raise exception 'restore'; end if;
  begin
    perform public.restore_statement_version(card,latest);
    raise exception 'stale restore accepted';
  exception when raise_exception then if sqlerrm not like 'Kart değişti%' then raise; end if; end;
  perform public.save_statement_version(card,cut_day,cut_day+10,200,next_rows);
  select version_id::bigint into strict latest from public.list_statement_versions(card) where restore_amount=100;
  perform public.add_card_expense(card,45,'Yeni hareket',cut_day+1);
  begin
    perform public.restore_statement_version(card,latest);
    raise exception 'new movement overwritten';
  exception when raise_exception then if sqlerrm not like 'Kart değişti%' then raise; end if; end;
  if exists(select from public.list_statement_versions(card) where restore_amount is not null) then raise exception 'stale'; end if;
  perform public.save_statement_version(card,cut_day,cut_day+10,100,first_rows);
  perform public.save_statement_version(card,cut_day,cut_day+10,200,next_rows);
  select version_id::bigint into strict latest from public.list_statement_versions(card) where restore_amount=100;
  insert into public.cards(user_id,bank_name,card_name,card_type,current_balance)
    values(auth.uid(),'Test','Test','banka_karti',500) returning id into bank;
  select id into strict archive_id from public.card_statement_archives where card_id=card and status='open';
  perform public.pay_card_statement(archive_id,bank,false,20);
  begin
    perform public.restore_statement_version(card,latest);
    raise exception 'payment overwritten';
  exception when raise_exception then if sqlerrm not like 'Kart değişti%' then raise; end if; end;
  if (select count(*) from public.card_statement_payments where statement_archive_id=archive_id)<>1 then raise exception 'payment lost'; end if;
  perform set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}',true);
  if exists(select from public.list_statement_versions(card)) then raise exception 'owner isolation'; end if;
  begin
    perform public.restore_statement_version(card,latest);
    raise exception 'cross user';
  exception when raise_exception then if sqlerrm <> 'Kart bulunamadı.' then raise; end if; end;
end $$;
rollback;
