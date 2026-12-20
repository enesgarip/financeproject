-- Store a private replay recipe. The browser only receives a summary and version id.
create table private.statement_versions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  statement_date date not null,
  due_date date,
  bank_amount numeric not null,
  actions jsonb not null,
  projection jsonb not null,
  state_key bytea not null,
  previous_id bigint,
  restored_from bigint
);
create index statement_versions_owner on private.statement_versions(user_id,card_id,id desc);
alter table private.statement_versions enable row level security;
revoke all on private.statement_versions from public, anon, authenticated;

-- Called only after owner validation. Any intervening change breaks the chain.
create function private.statement_state(p_card uuid) returns bytea
language sql stable set search_path = '' set timezone = 'UTC' as $$
  select sha256(convert_to(jsonb_build_array(
    to_jsonb(c),
    (select jsonb_agg(e order by e.id) from public.card_expenses e where e.card_id=c.id),
    (select jsonb_agg(i order by i.id) from public.card_installments i where i.card_id=c.id),
    (select jsonb_agg(a order by a.id) from public.card_statement_archives a where a.card_id=c.id),
    (select jsonb_agg(p order by p.id) from public.card_statement_payments p where p.card_id=c.id),
    (select max(l.id::text) from public.card_ledger l where l.card_id=c.id),
    (select count(*) from public.card_ledger l where l.card_id=c.id),
    (select jsonb_agg(h order by h.id) from public.transaction_history h
      join public.card_expenses e on e.id=h.matched_card_expense_id where e.card_id=c.id),
    (select jsonb_agg(r order by r.id) from public.refund_tracking r
      join public.card_expenses e on e.id=r.expense_id where e.card_id=c.id),
    (select jsonb_agg(s order by s.id) from public.car_service_completions s
      join public.card_expenses e on e.id=s.card_expense_id where e.card_id=c.id)
  )::text,'UTF8')) from public.cards c where c.id=p_card and c.user_id=auth.uid()
$$;
revoke all on function private.statement_state(uuid) from public,anon,authenticated;

create function private.apply_statement_version(p_card_id uuid, p_statement_date date,
  p_due_date date, p_bank_amount numeric, p_actions jsonb, p_restore_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  latest private.statement_versions;
  prior private.statement_versions;
  unchanged boolean;
  replayable boolean;
  receipt jsonb;
  amounts jsonb;
begin
  perform 1 from public.cards where id=p_card_id and user_id=owner_id and card_type='kredi_karti' for update;
  if not found then raise exception 'Kart bulunamadı.'; end if;
  perform 1 from public.card_statement_archives where card_id=p_card_id for update;
  perform 1 from public.card_expenses where card_id=p_card_id for update;
  perform 1 from public.card_installments where card_id=p_card_id for update;
  select * into latest from private.statement_versions where user_id=owner_id and card_id=p_card_id order by id desc limit 1;
  unchanged := latest.id is not null and latest.state_key=private.statement_state(p_card_id);

  if unchanged and p_restore_id is null and latest.statement_date=p_statement_date
     and latest.due_date is not distinct from p_due_date and latest.bank_amount=p_bank_amount
     and latest.actions=p_actions then
    return jsonb_build_object('importedCount',jsonb_array_length(p_actions),'bankAmount',p_bank_amount,'reused',true);
  end if;

  if p_restore_id is not null then
    if not unchanged or latest.id<>p_restore_id or latest.previous_id is null then
      raise exception 'Kart değişti veya önceki sürüm kullanılamıyor. Geçmişi yenile.';
    end if;
    select * into strict prior from private.statement_versions where id=latest.previous_id
      and user_id=owner_id and card_id=p_card_id and statement_date=latest.statement_date;
    p_statement_date := prior.statement_date;
    p_due_date := prior.due_date;
    p_bank_amount := prior.bank_amount;
    p_actions := prior.actions;
  end if;

  if exists (select 1 from public.card_statement_archives a where a.card_id=p_card_id
    and a.status='open' and a.statement_date<=p_statement_date
    and exists (select 1 from public.card_statement_payments p where p.statement_archive_id=a.id)) then
    raise exception 'Açık ekstreye ödeme yapılmış. Ödemeyi korumak için işlem durduruldu.';
  end if;

  -- Never replay payment/adjustment operations, cross a period, or reconstruct an older cut.
  replayable := unchanged and p_restore_id is null and latest.statement_date=p_statement_date
    and not exists (select 1 from jsonb_array_elements(latest.actions || p_actions) a
      where coalesce(a->>'kind','') not in ('expense','carryover'))
    and exists (select 1 from public.card_statement_archives where card_id=p_card_id
      and status='open' and statement_date=p_statement_date);

  receipt := public.replace_card_statement_import(p_card_id,p_statement_date,p_due_date,p_bank_amount,p_actions);
  select jsonb_build_array(debt_amount,statement_debt_amount,current_period_spending,provision_amount)
    into amounts from public.cards where id=p_card_id and user_id=owner_id;
  if p_restore_id is not null and amounts is distinct from prior.projection then
    raise exception 'Önceki borç tutarları doğrulanamadı. Geri alma iptal edildi.';
  end if;
  insert into private.statement_versions(user_id,card_id,statement_date,due_date,bank_amount,actions,projection,state_key,previous_id,restored_from)
    values(owner_id,p_card_id,p_statement_date,p_due_date,p_bank_amount,p_actions,amounts,private.statement_state(p_card_id),
      case when replayable then latest.id end,prior.id);
  return receipt;
end
$$;
revoke all on function private.apply_statement_version(uuid,date,date,numeric,jsonb,bigint) from public,anon,authenticated;

create function public.save_statement_version(p_card_id uuid,p_statement_date date,p_due_date date,p_bank_amount numeric,p_actions jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select private.apply_statement_version(p_card_id,p_statement_date,p_due_date,p_bank_amount,p_actions,null)
$$;
create function public.restore_statement_version(p_card_id uuid,p_version_id bigint)
returns jsonb language sql security definer set search_path = '' as $$
  select private.apply_statement_version(p_card_id,null,null,null,null,p_version_id)
$$;
create function public.list_statement_versions(p_card_id uuid)
returns table(version_id text,created_at timestamptz,statement_date date,bank_amount numeric,
  row_count integer,restored boolean,restore_amount numeric)
language sql security definer stable set search_path = '' as $$
  with recent as (
    select * from private.statement_versions where user_id=auth.uid() and card_id=p_card_id order by id desc limit 20
  )
  select v.id::text,v.created_at,v.statement_date,v.bank_amount,jsonb_array_length(v.actions),
    v.restored_from is not null,case when v.id=(select max(id) from recent)
      and v.previous_id is not null and v.state_key=private.statement_state(p_card_id) then prev.bank_amount end
  from recent v left join recent prev on prev.id=v.previous_id order by v.id desc
$$;
revoke all on function public.save_statement_version(uuid,date,date,numeric,jsonb),public.restore_statement_version(uuid,bigint),public.list_statement_versions(uuid) from public,anon;
grant execute on function public.save_statement_version(uuid,date,date,numeric,jsonb),public.restore_statement_version(uuid,bigint),public.list_statement_versions(uuid) to authenticated;
