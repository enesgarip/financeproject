// Sabit tarihli README çekimleri için e2e verisinin temsili finans portföyü.
import { bank, base, now, tables } from '../tests/e2e/audit-fixtures.ts'

const demoCards = [
  { ...bank, card_name: 'Günlük hesap', current_balance: 32840 },
  { ...tables.cards[1], card_name: 'Birikim hesabı', current_balance: 44850 },
  {
    ...tables.cards[2], bank_name: 'DenizBank', card_name: 'Bonus Gold', credit_limit: 90000,
    debt_amount: 13470, statement_debt_amount: 6450, current_period_spending: 6570,
    provision_amount: 450, statement_day: 17, due_day: 28,
  },
]

function expense(id, description, category, amount, day, cardId = 'credit-1', status = 'posted') {
  const spent_at = `2026-10-${day}`
  return {
    ...base, id, card_id: cardId, spent_at, amount, description, category, status,
    installment_count: 1, installment_amount: amount, source: 'manual',
    posted_at: status === 'posted' ? `${spent_at}T09:00:00.000Z` : null,
    statement_archive_id: null, current_settlement_id: null,
  }
}

function bill(id, title, amount, day, extra = {}) {
  return {
    ...base, id, title, amount, due_date: `2026-10-${day}`, category: 'Fatura',
    status: 'bekliyor', payment_method: 'manual', amount_status: 'exact',
    recurrence: 'monthly', recurrence_day: Number(day), recurrence_end_date: null,
    auto_source_card_id: null, ...extra,
  }
}

const demoLoan = {
  ...base, id: 'loan-auto', bank_name: 'Garanti BBVA', loan_name: 'Taşıt kredisi',
  total_amount: 88800, remaining_amount: 44400, monthly_payment: 7400,
  installment_day: 5, remaining_installments: 6, start_date: '2026-05-05',
  end_date: '2027-04-05', status: 'active',
}

const demoInstallments = Array.from({ length: 12 }, (_, index) => {
  const dueDate = new Date(Date.UTC(2026, 4 + index, 5)).toISOString().slice(0, 10)
  const paid = index < 6
  return {
    ...base, id: `loan-installment-${index + 1}`, loan_id: demoLoan.id, installment_no: index + 1,
    due_date: dueDate, amount: demoLoan.monthly_payment, status: paid ? 'ödendi' : 'bekliyor',
    paid_at: paid ? `${dueDate}T09:00:00.000Z` : null,
  }
})

export const screenshotRows = {
  cards: demoCards,
  account_ledger: demoCards.filter(card => card.card_type === 'banka_karti').map(card => ({
    ...base, id: `opening-${card.id}`, card_id: card.id, occurred_at: now,
    amount_kurus: card.current_balance * 100, kind: 'opening',
  })),
  card_ledger: [{
    ...base, id: 'opening-credit', card_id: 'credit-1', occurred_at: now,
    amount_kurus: 1347000, statement_delta_kurus: 645000, current_delta_kurus: 657000,
    provision_delta_kurus: 45000, kind: 'opening',
  }],
  card_expenses: [
    expense('market-1', 'Haftalık market alışverişi', 'Market', 2650, '24'),
    expense('market-2', 'Mahalle marketi', 'Market', 1660, '22', 'bank-1'),
    expense('transport-1', 'Akaryakıt', 'Ulaşım', 1550, '20'),
    expense('transport-2', 'Ulaşım kartı', 'Ulaşım', 780, '18', 'bank-1'),
    expense('food-1', 'Akşam yemeği', 'Yeme & İçme', 1180, '23'),
    expense('food-2', 'Kahve', 'Yeme & İçme', 440, '21'),
    expense('bill-electric', 'Elektrik faturası', 'Fatura', 915, '15'),
    expense('subscription-internet', 'Ev interneti', 'Fatura', 750, '08'),
    expense('shopping-1', 'Ev alışverişi', 'Alışveriş', 750, '25'),
    expense('health-1', 'Eczane', 'Sağlık', 590, '24', 'bank-1'),
    expense('pending-1', 'Bekleyen alışveriş', 'Alışveriş', 450, '26', 'credit-1', 'provision'),
    { ...expense('previous-1', 'Market alışverişi', 'Market', 7980, '13', 'bank-1'), spent_at: '2026-09-13', posted_at: '2026-09-13T09:00:00.000Z' },
  ],
  card_statement_archives: [{
    ...base, id: 'statement-open', card_id: 'credit-1', statement_date: '2026-10-17', due_date: '2026-10-28',
    statement_debt_amount: 6450, current_period_spending: 0, total_debt_amount: 6450, period_year: 2026,
    period_month: 10, status: 'open', paid_at: null,
  }],
  payments: [
    bill('water', 'Su faturası', 420, '29'),
    bill('gas', 'Doğalgaz faturası', 860, '30', { amount_status: 'estimated' }),
    bill('electric', 'Elektrik faturası', 915, '15', { due_date: '2026-11-15', payment_method: 'bank_auto', auto_source_card_id: 'credit-1' }),
    bill('internet', 'Ev interneti', 750, '08', { due_date: '2026-11-08', payment_method: 'bank_auto', auto_source_card_id: 'credit-1' }),
    bill('rent', 'Ev kirası', 18000, '01', { due_date: '2026-11-01', category: 'Kira / aidat' }),
  ],
  transaction_history: ['electric', 'internet'].map((id, index) => ({
    ...base, id: `receipt-${id}`, occurred_at: `2026-10-${index ? '08' : '15'}T09:00:00.000Z`,
    title: index ? 'Ev interneti' : 'Elektrik faturası', amount: index ? 750 : 915,
    type: 'payment', source_table: 'payments', source_id: id, source_event_id: null,
    matched_card_expense_id: index ? 'subscription-internet' : 'bill-electric',
    payment_due_date: `2026-10-${index ? '08' : '15'}`,
  })),
  salary_history: [{ ...tables.salary_history[0], title: 'Maaş', amount: 68500 }],
  loans: [demoLoan],
  loan_installments: demoInstallments,
  assets: [
    { ...tables.assets[0], name: 'BES birikimi', category: 'BES', unit: 'TRY', currency: null, estimated_value_try: 68400 },
    { ...base, id: 'asset-2', name: 'Gram altın', category: 'Altın', amount: 14, unit: 'gram', currency: null, estimated_value_try: 70000, auto_valued: true, valued_at: now, valuation_rate: 5000, symbol: null },
    { ...base, id: 'asset-3', name: 'Nakit dolar', category: 'Nakit', amount: 900, unit: 'adet', currency: 'USD', estimated_value_try: 36000, auto_valued: true, valued_at: now, valuation_rate: 40, symbol: null },
  ],
  savings_goals: [{ ...tables.savings_goals[0], name: 'Acil durum fonu', target_amount: 100000, current_amount: 42000, estimated_value_try: 42000 }],
  kasa_buckets: [
    { ...tables.kasa_buckets[0], name: 'Yıllık giderler', reserved_amount: 8500 },
    { ...tables.kasa_buckets[1], name: 'Acil durum payı', reserved_amount: 17500 },
  ],
  budgets: [{ ...base, id: 'budget-1', month: '2026-10-01', category: 'Market', limit_amount: 7800, limit_anchor: 'manual', limit_anchor_value: null }],
  net_worth_snapshots: [175600, 181900, 178650, 189350, 194200, 204220].map((netWorth, index) => ({
    ...base, id: `snapshot-${index}`, snapshot_date: `2026-10-${String(index * 4 + 4).padStart(2, '0')}`,
    net_worth: netWorth, total_assets: netWorth + 57870, total_debts: 57870,
    total_receivables: 0, usd_try: 40, gold_try: 5000,
  })),
  ai_chat_messages: [
    { ...base, id: 'message-2', role: 'assistant', content: 'Ekim kayıtlarında en yüksek kategori **Market**. Önce yaklaşan ödemelerden 28 Ekim ekstresini, ardından su ve doğalgaz faturalarını kontrol edebilirsin.' },
    { ...base, id: 'message-1', role: 'user', content: 'Bu ay en çok neye harcadım? Önce hangi ödemelere bakmalıyım?' },
  ],
}
