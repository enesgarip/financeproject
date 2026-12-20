-- No amounts, counts or identifiers in public CI. Read one consistent snapshot.
begin read only;
set local statement_timeout = '60s';
with balances as (
  select user_id,card_id,sum(amount_kurus) as total from public.account_ledger group by user_id,card_id
), debts as (
  select user_id,card_id,sum(amount_kurus) as total from public.card_ledger group by user_id,card_id
), plans as (
  select user_id,card_id,card_expense_id,installment_no
  from public.card_installments
  where card_expense_id is not null
  group by user_id,card_id,card_expense_id,installment_no
  having count(*) > 1 or installment_no < 1 or installment_no > min(installment_count)
)
select
  exists(select from public.cards c left join balances b on b.card_id=c.id and b.user_id=c.user_id
    where c.card_type='banka_karti' and round(c.current_balance*100) <> coalesce(b.total,0)) as balance_gap,
  exists(select from public.cards c left join debts d on d.card_id=c.id and d.user_id=c.user_id
    where c.card_type='kredi_karti' and round(c.debt_amount*100) <> coalesce(d.total,0)) as debt_gap,
  exists(select from plans) or exists(
    select from public.card_installments i left join public.card_expenses e
      on e.id=i.card_expense_id and e.user_id=i.user_id and e.card_id=i.card_id
    where i.card_expense_id is not null and (e.id is null or (e.status='cancelled' and i.status='scheduled'))
  ) as plan_gap
\gset
commit;
\if :balance_gap
  \echo 'Account ledger requires review'
\endif
\if :debt_gap
  \echo 'Card debt requires review'
\endif
\if :plan_gap
  \echo 'Installment schedule requires review'
\endif
select (:'balance_gap'::boolean or :'debt_gap'::boolean or :'plan_gap'::boolean) as has_gap
\gset
\if :has_gap
  do $$ begin raise exception 'Financial integrity check requires review'; end $$;
\endif
