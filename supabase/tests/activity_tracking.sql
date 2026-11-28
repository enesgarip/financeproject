begin;
delete from public.activity_checkpoints where user_id='11111111-1111-1111-1111-111111111111';
delete from public.activity_reviews where user_id='11111111-1111-1111-1111-111111111111';
delete from public.refund_tracking where user_id='11111111-1111-1111-1111-111111111111';
insert into auth.users(id,email) values('22222222-2222-2222-2222-222222222222','tracking-other@example.test') on conflict(id) do nothing;
insert into public.cards(id,user_id,bank_name,card_name,card_type,current_balance) values('aa282100-0000-4000-8000-000000000002','22222222-2222-2222-2222-222222222222','Test','Other','banka_karti',500);
insert into public.account_ledger(id,user_id,card_id,kind,amount_kurus) values('ee282100-0000-4000-8000-000000000002','22222222-2222-2222-2222-222222222222','aa282100-0000-4000-8000-000000000002','deposit',10000);
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
do $$
declare
 u uuid:=auth.uid(); bank uuid; cc uuid; expense uuid; refund uuid; deposit uuid;
 before_balance numeric; before_debt numeric; before_events bigint; payload jsonb; context jsonb; rejected boolean;
begin
 insert into public.cards(user_id,bank_name,card_name,card_type,current_balance) values(u,'Test','LOCAL-tracking','banka_karti',1000) returning id into bank;
 insert into public.cards(user_id,bank_name,card_name,card_type,credit_limit) values(u,'Test','LOCAL-refund','kredi_karti',10000) returning id into cc;
 perform public.add_card_expense(p_card_id=>cc,p_amount=>100,p_description=>'LOCAL-refund',p_spent_at=>current_date,p_status=>'posted');
 select id into expense from public.card_expenses where card_id=cc;
 perform public.record_manual_account_movement(bank,100,'in');
 select id into deposit from public.account_ledger where card_id=bank and kind='deposit' and amount_kurus=10000;
 select current_balance into before_balance from public.cards where id=bank;
 select debt_amount into before_debt from public.cards where id=cc;
 select count(*) into before_events from public.account_ledger where user_id=u;

 perform public.acknowledge_activity(now()-interval '30 minutes',jsonb_build_object(bank,1000));
 perform public.acknowledge_activity(now()-interval '1 hour',jsonb_build_object(bank,500));
 if (select seen_at from public.activity_checkpoints where user_id=u)<>now()-interval '30 minutes' then raise exception 'Eski cihaz checkpointi geriye taşıdı'; end if;
 context:=public.fetch_activity_tracking();
 if context->'balances'->>bank::text<>'1100.00' and (context->'balances'->>bank::text)::numeric<>1100 then raise exception 'Bakiye fotoğrafı yanlış'; end if;
 if exists(select 1 from jsonb_array_elements(context->'account_events') e where e->>'user_id'<>u::text) then raise exception 'Başka kullanıcının defteri sızdı'; end if;
 if jsonb_array_length(context->'recent_expenses')<1 then raise exception 'Yeni harcama eksik'; end if;

 rejected:=false; begin perform public.acknowledge_activity(now()+interval '1 minute','{}'); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Gelecek checkpoint kabul edildi'; end if;
 rejected:=false; begin perform public.acknowledge_activity(now(),jsonb_build_object('aa282100-0000-4000-8000-000000000002',500)); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Başka hesabın fotoğrafı kabul edildi'; end if;
 perform public.set_activity_review('category:'||expense,'one','reviewed');
 perform public.set_activity_review('category:'||expense,'two','snoozed',now()+interval '1 day');
 if (select count(*) from public.activity_reviews where user_id=u and item_key='category:'||expense)<>1 then raise exception 'İnceleme tekrarı çoğaldı'; end if;
 rejected:=false; begin perform public.set_activity_review('https://external.example','one','resolved'); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Serbest anahtar kabul edildi'; end if;
 rejected:=false; begin perform public.set_activity_review('category:'||expense,'one','snoozed',now()-interval '1 day'); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Geçmiş erteleme kabul edildi'; end if;
 perform public.set_activity_review('weekly:2026-11-23:movements','fp','reviewed');

 rejected:=false; begin perform public.track_expense_refund(expense,101,current_date+14); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Harcama üstü iade kabul edildi'; end if;
 rejected:=false; begin perform public.track_expense_refund(expense,'NaN'::numeric,current_date+14); exception when others then rejected:=true; end;
 if not rejected then raise exception 'NaN iade kabul edildi'; end if;
 perform public.track_expense_refund(expense,100,current_date+14);
 perform public.track_expense_refund(expense,100,current_date+14);
 rejected:=false; begin perform public.track_expense_refund(expense,50,current_date+14); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Farklı gövdeli tekrar sessizce kabul edildi'; end if;
 if (select count(*) from public.refund_tracking where expense_id=expense)<>1 then raise exception 'İade tekrarı çoğaldı'; end if;
 select id into refund from public.refund_tracking where expense_id=expense;
 rejected:=false; begin perform public.match_tracked_refund(refund,'account','ee282100-0000-4000-8000-000000000002'); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Başka kullanıcının hareketi iadeye bağlandı'; end if;
 rejected:=false; begin perform public.match_tracked_refund(refund,'account',(select id from public.account_ledger where card_id=bank and kind='opening')); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Açılış iade kanıtı oldu'; end if;
 perform public.match_tracked_refund(refund,'account',deposit);
 perform public.match_tracked_refund(refund,'account',deposit);
 perform public.add_card_expense(p_card_id=>cc,p_amount=>100,p_description=>'LOCAL-second-refund',p_spent_at=>current_date,p_status=>'posted');
 perform public.track_expense_refund((select id from public.card_expenses where card_id=cc and description='LOCAL-second-refund'),100,current_date+14);
 rejected:=false; begin perform public.match_tracked_refund((select id from public.refund_tracking where expense_id<>expense and user_id=u),'account',deposit); exception when unique_violation then rejected:=true; end;
 if not rejected then raise exception 'Aynı hareket ikinci iadede kullanıldı'; end if;
 -- İkinci harcama test amaçlıdır; aşağıdaki finansal etkisizlik ölçümünün tabanını yenile.
 select debt_amount into before_debt from public.cards where id=cc;
 if (select current_balance from public.cards where id=bank)<>before_balance or (select debt_amount from public.cards where id=cc)<>before_debt or (select count(*) from public.account_ledger where user_id=u)<>before_events then raise exception 'Takip finansal kayıtları değiştirdi'; end if;
 rejected:=false; begin insert into public.refund_tracking(user_id,expense_id,expected_amount,expected_by) values(u,expense,100,current_date); exception when insufficient_privilege then rejected:=true; end;
 if not rejected then raise exception 'Takip doğrudan yazılabildi'; end if;

 -- Yedek yalnız fixture ebeveynlerini içerir. Restore kendi kullanıcı sınırında atomiktir.
 payload:=jsonb_build_object('schema','financeproject-v2','tables',jsonb_build_object(
  'cards',(select jsonb_agg(c) from public.cards c where c.id in (bank,cc)),
  'card_expenses',(select jsonb_agg(e) from public.card_expenses e where e.card_id=cc),
  'activity_reviews',(select jsonb_agg(r) from public.activity_reviews r where r.user_id=u),
  'refund_tracking',(select jsonb_agg(r) from public.refund_tracking r where r.user_id=u)
 ));
 perform public.restore_user_finance_data_tx(payload);
 if exists(select 1 from public.activity_checkpoints where user_id=u) then raise exception 'Restore eski bakiye fotoğrafını korudu'; end if;
 if not exists(select 1 from public.refund_tracking where id=refund and status='waiting' and matched_id is null) then raise exception 'Restore eski ledger kanıtını doğrulanmış saydı'; end if;
 if not exists(select 1 from public.activity_reviews where item_key='weekly:2026-11-23:movements' and user_id=u) then raise exception 'Haftalık ilerleme restore edilmedi'; end if;
 perform public.cancel_refund_tracking(refund);
 perform public.cancel_refund_tracking(refund);
 if not exists(select 1 from public.refund_tracking where id=refund and status='cancelled') then raise exception 'İade beklentisi kapanmadı'; end if;
 perform public.reset_user_finance_data();
 if exists(select 1 from public.activity_reviews where user_id=u) or exists(select 1 from public.refund_tracking where user_id=u) then raise exception 'Reset takipleri temizlemedi'; end if;
 if has_function_privilege('anon','public.fetch_activity_tracking()','execute') or has_function_privilege('authenticated','public.reset_user_finance_data_without_activity()','execute') then raise exception 'RPC yetki sınırı yanlış'; end if;
 raise notice 'GECTI: takip, monoton checkpoint, sahiplik, güvenli tekrar, finansal etkisizlik ve restore';
end $$;
reset role;
do $$
declare subscription uuid; kind text;
begin
 if not exists(select 1 from public.cards where id='aa282100-0000-4000-8000-000000000002') then raise exception 'Reset başka hesabı sildi'; end if;
 insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values('11111111-1111-1111-1111-111111111111','https://test.example/activity','fake','fake') returning id into subscription;
 insert into public.notification_preferences(user_id,payments_enabled,statements_enabled) values('11111111-1111-1111-1111-111111111111',false,false)
 on conflict(user_id) do update set payments_enabled=false,statements_enabled=false,quiet_hours_start=null,quiet_hours_end=null;
 foreach kind in array array['card_statement_due','personal_debt_due','expected_payment_missing','refund_expected'] loop
  if public.claim_notification_delivery('11111111-1111-1111-1111-111111111111',kind,'test-activity',subscription) is not null then raise exception 'Kapalı takip türü claim edildi: %',kind; end if;
 end loop;
end $$;
rollback;
