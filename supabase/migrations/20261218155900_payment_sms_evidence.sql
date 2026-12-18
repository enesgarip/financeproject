-- İptal edilen kopyanın yerine yalnız aynı saniyede gelen iki farklı DenizBank
-- şablonuyla kanıtlanmış tek aktif harcamayı göster. Finansal geçmişi değiştirme.
create view private.payment_sms_evidence with (security_invoker = true) as
with candidates as materialized (
  select h.user_id, h.id history_id, x.id expense_id, x.amount, x.spent_at,
         old.source_event_id old_key, x.source_event_id live_key
  from public.transaction_history h
  join public.payments p on p.id = h.source_id and p.user_id = h.user_id
  join public.card_expenses old on old.id = h.matched_card_expense_id and old.user_id = h.user_id
  join public.card_expenses x on x.user_id = old.user_id and x.card_id = old.card_id
    and x.spent_at = old.spent_at and x.amount = old.amount and x.description = old.description
  where h.type = 'payment' and h.source_table = 'payments'
    and h.amount = old.amount and abs(h.payment_due_date - old.spent_at) <= 7
    and p.payment_method = 'bank_auto' and p.auto_source_card_id = old.card_id
    and old.status = 'cancelled' and x.status in ('posted','provision')
    and old.source = 'sms' and x.source = 'sms' and x.installment_count = 1
    and old.source_event_id <> x.source_event_id
    and not exists (select 1 from public.transaction_history used
      where used.user_id = h.user_id and used.matched_card_expense_id = x.id)
), messages as materialized (
  select distinct s.user_id, s.amount,
    encode(sha256(convert_to(body, 'UTF8')), 'hex') event_key,
    coalesce(masked[1],standard[2]) last_four,
    coalesce(masked[2],standard[1]) bank_time,
    masked is not null is_masked
  from public.sms_log s
  cross join lateral (select btrim(regexp_replace(s.raw_sms,'\s+',' ','g')) body) normalized
  cross join lateral (select
    regexp_match(body,'[0-9]{6}\*+([0-9]{4}) kart[ıi]n[ıi]zla ([0-9]{2}\.[0-9]{2}\.[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}) tarihinde ','i') masked,
    regexp_match(body,'([0-9]{2}\.[0-9]{2}\.[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}) tarihinde ([0-9]{4}) ile biten kart[ıi]n[ıi]zla,','i') standard
  ) formats
  where s.status='success' and s.sms_type='card_expense'
    and exists (select 1 from candidates c where c.user_id=s.user_id and c.amount=s.amount)
), pairs as (
  select distinct c.history_id, c.expense_id
  from candidates c
  join messages a on a.user_id=c.user_id and a.event_key=c.old_key and a.amount=c.amount
  join messages b on b.user_id=c.user_id and b.event_key=c.live_key and b.amount=c.amount
    and a.is_masked <> b.is_masked and a.last_four=b.last_four and a.bank_time=b.bank_time
  where left(a.bank_time,10)=to_char(c.spent_at,'DD.MM.YYYY')
)
select history_id, expense_id from (
  select pairs.*, count(*) over(partition by history_id) histories,
    count(*) over(partition by expense_id) expenses from pairs
) checked where histories=1 and expenses=1;
revoke all on private.payment_sms_evidence from public, anon;
grant select on private.payment_sms_evidence to authenticated;

-- Yayın öncesi yalnız toplamı doğrula. Kişisel bilgiler ve SMS metni loglanmaz.
do $$
declare n integer;
begin
  select count(*) into n from private.payment_sms_evidence;
  raise notice 'Verified SMS replacement links: %', n;
end $$;

-- F009: preserve every open liability; the history limit applies only to paid archives.
create or replace function public.fetch_finance_snapshot(
  p_window_start timestamptz,
  p_window_start_date date,
  p_statement_limit integer default 120
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $fn$
declare
  v_payload jsonb;
  v_rows jsonb;
  v_missing text[] := array[]::text[];
  v_tbl text;
  v_query text;
begin
  if (select auth.uid()) is null then
    raise exception 'Oturum bulunamadı.';
  end if;

  -- Zorunlu tablolar (legacy requiredRows): statik SQL bilinçli — tablo yoksa
  -- "relation does not exist" hatası aynen görünür kalmalı.
  select jsonb_build_object(
    'assets', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.assets t),
    'cards', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cards t),
    'loans', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.loans t),
    'loan_installments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.loan_installments t),
    'debts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.debts t),
    'payments', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.payments t),
    'salary_history', (select coalesce(jsonb_agg(to_jsonb(t) order by t.effective_date desc), '[]'::jsonb) from public.salary_history t),
    'transaction_history', (
      select coalesce(jsonb_agg(
        case when evidence.expense_id is null then to_jsonb(t)
             else to_jsonb(t) || jsonb_build_object('matched_card_expense_id', evidence.expense_id) end
        order by t.occurred_at desc), '[]'::jsonb)
      from public.transaction_history t
      left join private.payment_sms_evidence evidence on evidence.history_id = t.id
      where t.occurred_at >= p_window_start),
    'card_expenses', (select coalesce(jsonb_agg(to_jsonb(t) order by t.spent_at desc), '[]'::jsonb) from public.card_expenses t where t.spent_at >= p_window_start_date)
  )
  into v_payload;

  -- Opsiyonel tablolar (legacy optionalRows): dinamik SQL bilinçli — statik
  -- referans tablo yokken TÜM fonksiyonu kırardı. Kullanılmayan USING
  -- parametresi serbesttir; her sorgu yalnız ihtiyacı olan $n'i okur.
  for v_tbl, v_query in
    select * from (values
      ('budgets', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.month desc), '[]'::jsonb) from public.budgets t where t.month >= $1$q$),
      ('card_installments', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.due_month asc), '[]'::jsonb) from public.card_installments t$q$),
      ('card_statement_archives', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.statement_date desc, t.id desc), '[]'::jsonb) from (select * from public.card_statement_archives where status = 'open' union all (select * from public.card_statement_archives where status = 'paid' order by statement_date desc, id desc limit greatest(0, coalesce($2, 120)))) t$q$),
      ('card_statement_payments', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.paid_at desc), '[]'::jsonb) from public.card_statement_payments t$q$),
      ('savings_goals', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from public.savings_goals t$q$),
      ('savings_goal_components', $q$select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.savings_goal_components t$q$),
      ('savings_goal_sources', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.sort_order asc), '[]'::jsonb) from public.savings_goal_sources t$q$),
      ('account_reconciliations', $q$select coalesce(jsonb_agg(to_jsonb(t) order by t.reconciled_at desc), '[]'::jsonb) from public.account_reconciliations t$q$)
    ) as cfg(tbl, query)
  loop
    if to_regclass('public.' || v_tbl) is null then
      v_missing := v_missing || v_tbl;
      v_rows := '[]'::jsonb;
    else
      execute v_query into v_rows using p_window_start_date, p_statement_limit;
    end if;
    v_payload := v_payload || jsonb_build_object(v_tbl, v_rows);
  end loop;

  return v_payload || jsonb_build_object('missing_tables', to_jsonb(v_missing));
end;
$fn$;

revoke execute on function public.fetch_finance_snapshot(timestamptz, date, integer) from public;
revoke execute on function public.fetch_finance_snapshot(timestamptz, date, integer) from anon;
grant execute on function public.fetch_finance_snapshot(timestamptz, date, integer) to authenticated;
