-- Eski çift bildirimlerde tüm SMS metinleri doğrulanamasa da sabit tutarlı
-- planı iki provizyon, iptal ve kesinleşme geçmişiyle doğrula.
create or replace view private.payment_sms_evidence with (security_invoker = true) as
with candidates as materialized (
  select h.user_id, h.id history_id, x.id expense_id, x.amount, x.spent_at,
         old.source_event_id old_key, x.source_event_id live_key,
         old.id original_id, old.description,
         (p.match_amount = x.amount and h.payment_due_date = x.spent_at
          and old.installment_count = 1 and x.status = 'posted') fixed_plan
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
    and c.old_key <> c.live_key
  union
  select c.history_id, c.expense_id from candidates c
  where c.fixed_plan
    and exists (
      select 1 from public.transaction_history a
      join public.transaction_history b on b.user_id=a.user_id
        and b.source_table=a.source_table and b.type=a.type
        and b.title=a.title and b.amount=a.amount and b.note=a.note
        and date_trunc('minute',b.occurred_at)=date_trunc('minute',a.occurred_at)
      where a.user_id=c.user_id and a.source_table='card_expenses' and a.type='card'
        and a.source_id=c.original_id and b.source_id=c.expense_id
        and a.title=c.description and a.amount=c.amount
        and a.note='Kart harcamasi provizyona alindi.'
    )
    and exists (select 1 from public.transaction_history t where t.user_id=c.user_id
      and t.type='card' and t.source_table='card_expenses' and t.source_id=c.original_id
      and t.amount=c.amount and t.title=c.description || ' provizyonu iptal edildi')
    and exists (select 1 from public.transaction_history t where t.user_id=c.user_id
      and t.type='card' and t.source_table='card_expenses' and t.source_id=c.expense_id
      and t.amount=c.amount and t.title=c.description || ' provizyonu kesinlesti')
)
select history_id, expense_id from (
  select pairs.*, count(*) over(partition by history_id) histories,
    count(*) over(partition by expense_id) expenses from pairs
) checked where histories=1 and expenses=1;
