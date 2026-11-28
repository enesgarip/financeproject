-- Takip bilgisi finansal kayıt değildir; ledger/borç/ödeme yazımı yapmaz.
create table public.activity_checkpoints (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 seen_at timestamptz not null, balances jsonb not null default '{}'::jsonb check(jsonb_typeof(balances)='object')
);
create table public.activity_reviews (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 item_key text not null check(length(item_key) between 1 and 160),
 fingerprint text not null check(length(fingerprint) between 1 and 256),
 status text not null check(status in ('open','reviewed','snoozed','resolved')),
 snoozed_until timestamptz,
 unique(user_id,item_key),
 check((status='snoozed')=(snoozed_until is not null))
);
create table public.refund_tracking (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 expense_id uuid not null, expected_amount numeric(14,2) not null check(expected_amount>0),
 expected_by date not null, status text not null default 'waiting' check(status in ('waiting','matched','cancelled')),
 matched_kind text check(matched_kind in ('account','card')), matched_id uuid,
 unique(user_id,expense_id),
 foreign key(expense_id,user_id) references public.card_expenses(id,user_id) on delete cascade,
 check((status='matched')=(matched_id is not null and matched_kind is not null)),
 check((matched_id is null)=(matched_kind is null))
);
create unique index refund_tracking_evidence_idx on public.refund_tracking(user_id,matched_kind,matched_id) where matched_id is not null;

alter table public.activity_checkpoints enable row level security;
alter table public.activity_reviews enable row level security;
alter table public.refund_tracking enable row level security;
create policy "own checkpoints" on public.activity_checkpoints for select to authenticated using(user_id=(select auth.uid()));
create policy "own reviews" on public.activity_reviews for select to authenticated using(user_id=(select auth.uid()));
create policy "own refunds" on public.refund_tracking for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.activity_checkpoints,public.activity_reviews,public.refund_tracking from public,anon,authenticated;
grant select on public.activity_checkpoints,public.activity_reviews,public.refund_tracking to authenticated;
grant all on public.activity_checkpoints,public.activity_reviews,public.refund_tracking to service_role;

create function public.fetch_activity_tracking()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'read_at',now(), 'ledger_since',now()-interval '90 days',
  'checkpoint',(select to_jsonb(c) from public.activity_checkpoints c where user_id=(select auth.uid())),
  'balances',coalesce((select jsonb_object_agg(id,current_balance) from public.cards where user_id=(select auth.uid()) and card_type='banka_karti'),'{}'::jsonb),
  'reviews',coalesce((select jsonb_agg(r) from public.activity_reviews r where user_id=(select auth.uid())),'[]'::jsonb),
  'refunds',coalesce((select jsonb_agg(r order by r.created_at desc) from public.refund_tracking r where user_id=(select auth.uid())),'[]'::jsonb),
  'recent_expenses',coalesce((select jsonb_agg(e order by e.created_at desc) from public.card_expenses e where e.user_id=(select auth.uid()) and e.created_at>(select seen_at from public.activity_checkpoints where user_id=(select auth.uid()))),'[]'::jsonb),
  'recent_history',coalesce((select jsonb_agg(e order by e.created_at desc) from public.transaction_history e where e.user_id=(select auth.uid()) and e.created_at>(select seen_at from public.activity_checkpoints where user_id=(select auth.uid()))),'[]'::jsonb),
  'account_events',coalesce((select jsonb_agg(e order by e.created_at,e.id) from public.account_ledger e where user_id=(select auth.uid()) and created_at>=now()-interval '90 days'),'[]'::jsonb),
  'card_credits',coalesce((select jsonb_agg(e order by e.created_at,e.id) from public.card_ledger e where user_id=(select auth.uid()) and created_at>=now()-interval '90 days' and kind='credit' and amount_kurus<0),'[]'::jsonb),
  'sms_errors',coalesce((select jsonb_agg(jsonb_build_object('id',id,'created_at',created_at,'error_message',error_message)) from public.sms_log where user_id=(select auth.uid()) and status='error' and created_at>=now()-interval '30 days'),'[]'::jsonb)
 ) where (select auth.uid()) is not null
$$;

create function public.acknowledge_activity(p_read_at timestamptz,p_balances jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid());
begin
 if u is null then raise exception 'Oturum bulunamadı.'; end if;
 if p_read_at is null or p_read_at>now() or p_read_at<now()-interval '1 day' then raise exception 'Özeti yenileyip tekrar dene.'; end if;
 if jsonb_typeof(p_balances) is distinct from 'object' or pg_column_size(p_balances)>65536 then raise exception 'Geçersiz bakiye fotoğrafı.'; end if;
 if exists(select 1 from jsonb_each(p_balances) b where jsonb_typeof(b.value)<>'number' or not exists(select 1 from public.cards c where c.id::text=b.key and c.user_id=u and c.card_type='banka_karti')) then raise exception 'Geçersiz hesap fotoğrafı.'; end if;
 insert into public.activity_checkpoints(user_id,seen_at,balances) values(u,p_read_at,p_balances)
 on conflict(user_id) do update set seen_at=excluded.seen_at,balances=excluded.balances,updated_at=now()
 where public.activity_checkpoints.seen_at<excluded.seen_at;
end $$;

create function public.set_activity_review(p_key text,p_fingerprint text,p_status text,p_snoozed_until timestamptz default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid());
begin
 if u is null then raise exception 'Oturum bulunamadı.'; end if;
 if p_key is null or p_key !~ '^(sms|foreign|category|reconciliation|subscription|due|missing|refund|weekly):[A-Za-z0-9:._-]+$' then raise exception 'Geçersiz inceleme anahtarı.'; end if;
 if p_status='snoozed' and (p_snoozed_until is null or p_snoozed_until<=now() or p_snoozed_until>now()+interval '31 days') then raise exception 'Geçersiz erteleme tarihi.'; end if;
 insert into public.activity_reviews(user_id,item_key,fingerprint,status,snoozed_until)
 values(u,p_key,p_fingerprint,p_status,case when p_status='snoozed' then p_snoozed_until end)
 on conflict(user_id,item_key) do update set fingerprint=excluded.fingerprint,status=excluded.status,snoozed_until=excluded.snoozed_until,updated_at=now();
end $$;

create function public.track_expense_refund(p_expense_id uuid,p_amount numeric,p_expected_by date)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid()); e public.card_expenses%rowtype;
begin
 if u is null then raise exception 'Oturum bulunamadı.'; end if;
 select * into e from public.card_expenses where id=p_expense_id and user_id=u for share;
 if not found then raise exception 'Harcama bulunamadı.'; end if;
 if p_amount is null or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount<=0 or round(p_amount,2)>e.amount or p_expected_by is null then raise exception 'Geçerli tutar ve beklenen tarih gir.'; end if;
 insert into public.refund_tracking(user_id,expense_id,expected_amount,expected_by) values(u,e.id,round(p_amount,2),p_expected_by)
 on conflict(user_id,expense_id) do nothing;
 if exists(select 1 from public.refund_tracking where user_id=u and expense_id=e.id and (expected_amount<>round(p_amount,2) or expected_by<>p_expected_by)) then raise exception 'Bu harcama farklı tutar veya tarihle zaten takipte. Mevcut iade takibini kontrol et.'; end if;
end $$;

create function public.match_tracked_refund(p_refund_id uuid,p_kind text,p_event_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid()); r public.refund_tracking%rowtype; v_amount bigint; v_date timestamptz; e public.card_expenses%rowtype;
begin
 if u is null then raise exception 'Oturum bulunamadı.'; end if;
 select * into r from public.refund_tracking where id=p_refund_id and user_id=u for update;
 if not found then raise exception 'İade takibi bulunamadı.'; end if;
 if r.status='matched' and r.matched_kind=p_kind and r.matched_id=p_event_id then return; end if;
 if r.status<>'waiting' then raise exception 'Bu takip zaten kapandı.'; end if;
 select * into e from public.card_expenses where id=r.expense_id and user_id=u;
 if p_kind='account' then
  select amount_kurus,occurred_at into v_amount,v_date from public.account_ledger where id=p_event_id and user_id=u and kind='deposit' and amount_kurus>0;
 elsif p_kind='card' then
  select -amount_kurus,occurred_at into v_amount,v_date from public.card_ledger where id=p_event_id and user_id=u and kind='credit' and amount_kurus<0 and card_id=e.card_id;
 else raise exception 'Geçersiz hareket türü.';
 end if;
 if v_amount is null or v_amount<>round(r.expected_amount*100)::bigint or v_date<(e.spent_at::date::timestamp at time zone 'Europe/Istanbul') or v_date>now() then raise exception 'Hareketin tutarı veya tarihi iadeyle uyumlu değil.'; end if;
 update public.refund_tracking set status='matched',matched_kind=p_kind,matched_id=p_event_id,updated_at=now() where id=r.id;
end $$;

create function public.cancel_refund_tracking(p_refund_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null then raise exception 'Oturum bulunamadı.'; end if;
 update public.refund_tracking set status='cancelled',updated_at=now() where id=p_refund_id and user_id=(select auth.uid()) and status='waiting';
end $$;

revoke all on function public.fetch_activity_tracking(),public.acknowledge_activity(timestamptz,jsonb),public.set_activity_review(text,text,text,timestamptz),public.track_expense_refund(uuid,numeric,date),public.match_tracked_refund(uuid,text,uuid),public.cancel_refund_tracking(uuid) from public,anon;
grant execute on function public.fetch_activity_tracking(),public.acknowledge_activity(timestamptz,jsonb),public.set_activity_review(text,text,text,timestamptz),public.track_expense_refund(uuid,numeric,date),public.match_tracked_refund(uuid,text,uuid),public.cancel_refund_tracking(uuid) to authenticated;

-- Reset yeni takipleri de temizler. Eski reset/restore sözleşmesi korunur.
alter function public.reset_user_finance_data() rename to reset_user_finance_data_without_activity;
revoke all on function public.reset_user_finance_data_without_activity() from public,anon,authenticated;
create function public.reset_user_finance_data() returns void language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null then raise exception 'Oturum bulunamadı.'; end if;
 delete from public.refund_tracking where user_id=(select auth.uid());
 delete from public.activity_reviews where user_id=(select auth.uid());
 delete from public.activity_checkpoints where user_id=(select auth.uid());
 perform public.reset_user_finance_data_without_activity();
end $$;
revoke all on function public.reset_user_finance_data() from public,anon;
grant execute on function public.reset_user_finance_data() to authenticated;

alter function public.restore_user_finance_data_tx(jsonb) rename to restore_user_finance_data_tx_without_activity;
revoke all on function public.restore_user_finance_data_tx_without_activity(jsonb) from public,anon,authenticated;
create function public.restore_user_finance_data_tx(p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid()); t text; rows jsonb; result jsonb; n integer;
begin
 if u is null then raise exception 'Oturum bulunamadı.'; end if;
 if coalesce(p_payload->>'schema','')<>'financeproject-v2' then raise exception 'Tanınmayan yedek şeması.'; end if;
 if jsonb_typeof(p_payload->'tables') is distinct from 'object' then raise exception 'Yedek gövdesi (tables) eksik ya da nesne değil.'; end if;
 if pg_column_size(p_payload)>32*1024*1024 then raise exception 'Yedek dosyası beklenmedik kadar büyük (32 MB sınırı).'; end if;
 foreach t in array array['activity_reviews','refund_tracking'] loop
  rows:=p_payload->'tables'->t;
  if rows is not null then
   if jsonb_typeof(rows)<>'array' then raise exception 'Takip kayıtları liste olmalı.'; end if;
   if exists(select 1 from jsonb_array_elements(rows) r where jsonb_typeof(r)<>'object') then raise exception 'Geçersiz takip kaydı.'; end if;
   if exists(select 1 from jsonb_array_elements(rows) r,jsonb_object_keys(r) k where not exists(select 1 from pg_catalog.pg_attribute a where a.attrelid=('public.'||t)::regclass and a.attname=k and a.attnum>0 and not a.attisdropped)) then raise exception 'Tanınmayan takip alanı.'; end if;
  end if;
 end loop;
 result:=public.restore_user_finance_data_tx_without_activity(jsonb_set(p_payload,'{tables}',(p_payload->'tables')-'activity_reviews'-'refund_tracking'));
 insert into public.activity_reviews
 select (jsonb_populate_record(null::public.activity_reviews,jsonb_build_object('id',gen_random_uuid(),'created_at',now(),'updated_at',now())||r||jsonb_build_object('user_id',u))).*
 from jsonb_array_elements(coalesce(p_payload->'tables'->'activity_reviews','[]'::jsonb)) r;
 get diagnostics n=row_count;
 result:=jsonb_set(result,'{tables,activity_reviews}',to_jsonb(n),true);
 -- Ledger kimlikleri restore'da yeniden doğar; eski iade eşleşmesi doğrulanmış sayılmaz.
 insert into public.refund_tracking
 select (jsonb_populate_record(null::public.refund_tracking,jsonb_build_object('id',gen_random_uuid(),'created_at',now(),'updated_at',now())||r||jsonb_build_object('user_id',u,'status',case when r->>'status'='cancelled' then 'cancelled' else 'waiting' end,'matched_id',null,'matched_kind',null))).*
 from jsonb_array_elements(coalesce(p_payload->'tables'->'refund_tracking','[]'::jsonb)) r;
 get diagnostics n=row_count;
 return jsonb_set(result,'{tables,refund_tracking}',to_jsonb(n),true);
end $$;
revoke all on function public.restore_user_finance_data_tx(jsonb) from public,anon;
grant execute on function public.restore_user_finance_data_tx(jsonb) to authenticated;

-- Aday okumasından sonra değişen tercih teslim claim'inde de uygulanır.
-- Mevcut lease/tekilleştirme gövdesini koru; yalnız tür→tercih eşlemesini genişlet.
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('public.claim_notification_delivery(uuid,text,text,uuid)'::regprocedure);
 updated:=replace(definition,$old$when p_type='payment_due_tomorrow' then$old$,$new$when p_type in ('payment_due_tomorrow','personal_debt_due','expected_payment_missing','refund_expected') then$new$);
 updated:=replace(updated,$old$when p_type in ('card_statement_cut_3d','card_statement_cut_receipt') then$old$,$new$when p_type in ('card_statement_cut_3d','card_statement_cut_receipt','card_statement_due') then$new$);
 if updated=definition or position('card_statement_due' in updated)=0 or position('refund_expected' in updated)=0 then raise exception 'Bildirim tercih gövdesi beklenenden farklı.'; end if;
 execute updated;
end $$;
