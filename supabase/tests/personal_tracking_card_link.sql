-- Kart bağlantısı: sahiplik, tutar, yedek/restore ve reset.
begin;
insert into auth.users(id, email) values
 ('7a140000-0000-4000-8000-000000000001', 'track-card@local.test'),
 ('7a140000-0000-4000-8000-000000000002', 'track-card-other@local.test');
insert into public.cards(id, user_id, bank_name, card_name, card_type) values
 ('7a140000-0000-4000-8000-000000000003', '7a140000-0000-4000-8000-000000000001', 'Test', 'Kart', 'kredi_karti'),
 ('7a140000-0000-4000-8000-000000000004', '7a140000-0000-4000-8000-000000000002', 'Test', 'Başkasının kartı', 'kredi_karti'),
 ('7a140000-0000-4000-8000-000000000005', '7a140000-0000-4000-8000-000000000001', 'Test', 'Hesap', 'banka_karti');
set local role authenticated;
set local request.jwt.claims = '{"sub":"7a140000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
 v_user uuid := '7a140000-0000-4000-8000-000000000001';
 v_card uuid := '7a140000-0000-4000-8000-000000000003';
 v_id uuid := '7a140000-0000-4000-8000-000000000006';
 v_payload jsonb;
 v_bad uuid;
begin
 insert into public.personal_tracking_entries(id,user_id,person_name,amount,occurred_on,linked_card_id)
 values(v_id,v_user,'Kardeşim',0,current_date,v_card);
 foreach v_bad in array array['7a140000-0000-4000-8000-000000000004'::uuid, '7a140000-0000-4000-8000-000000000005'::uuid] loop
   begin
     update public.personal_tracking_entries set linked_card_id = v_bad where id = v_id;
     raise exception 'Geçersiz kart kabul edildi';
   exception when raise_exception then
     if sqlerrm <> 'Takip için kendine ait bir kredi kartı seç.' then raise; end if;
   end;
 end loop;
 begin
   update public.personal_tracking_entries set linked_card_id = null where id = v_id;
   raise exception 'Sıfır manuel tutar kabul edildi';
 exception when check_violation then null;
 end;
 update public.personal_tracking_entries set amount = 123.45, linked_card_id = null where id = v_id;
 update public.personal_tracking_entries set linked_card_id = v_card where id = v_id;
 v_payload := jsonb_build_object('schema','financeproject-v2','tables',jsonb_build_object(
   'cards',(select jsonb_agg(to_jsonb(c)) from public.cards c where user_id = v_user),
   'personal_tracking_entries',(select jsonb_agg(to_jsonb(t)) from public.personal_tracking_entries t where user_id = v_user)));
 perform public.restore_user_finance_data_tx(v_payload);
 if not exists(select 1 from public.personal_tracking_entries where id = v_id and linked_card_id = v_card and amount = 123.45) then
   raise exception 'Yedek kart bağlantısını korumadı';
 end if;
 perform public.reset_user_finance_data();
 if exists(select 1 from public.personal_tracking_entries where user_id = v_user) then raise exception 'Reset başarısız'; end if;
 -- Eski yedekler bağlantısız elle kayıt olarak kalır.
 v_payload := jsonb_set(v_payload, '{tables,personal_tracking_entries,0}', (v_payload #> '{tables,personal_tracking_entries,0}') - 'linked_card_id');
 perform public.restore_user_finance_data_tx(v_payload);
 if not exists(select 1 from public.personal_tracking_entries where id = v_id and linked_card_id is null) then raise exception 'Eski yedek başarısız'; end if;
end;
$$;
set constraints all immediate;
rollback;
