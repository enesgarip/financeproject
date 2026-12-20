import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addCardExpense,
  fetchCardInstallmentMatchRows,
  fetchCardExpenseMatchRows,
  fetchExpenseSourceRows,
  fetchCardInstallments,
  fetchRecentCardExpenses,
  fetchPostedInstallmentExpenses,
  fetchUncategorizedExpenses,
  fetchStatementArchives,
  fetchStatementPayments,
  fetchSubscriptionExpenses,
  payPaymentFromCardImport,
  replaceCardStatementImport,
  recordCardInstallmentCarryover,
  setProvisionInstallments,
  updateCardExpenseHealthMetadata,
} from './cardsRepo'

const supabaseMocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: supabaseMocks.rpc,
    from: supabaseMocks.from,
  },
}))

function readQuery(response: { data: unknown[] | null; error: { message: string } | null }) {
  return {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), lt: vi.fn().mockReturnThis(),
    then: (resolve: (value: typeof response) => unknown) => Promise.resolve(response).then(resolve),
  }
}

describe('kart ayrıntısı veri kapsamı', () => {
  it('1200 kaynak satırını tam okur ve sayfa hatasını başarı saymaz', async () => {
    const page = (start: number, count: number) => ({ ...readQuery({ data: Array.from({ length: count }, (_, i) => ({ id: String(start - i).padStart(5, '0'), spent_at: '2026-11-03', source: start - i > 600 ? 'sms' : 'manual' })), error: null }), gte: vi.fn().mockReturnThis() })
    supabaseMocks.from.mockReturnValueOnce(page(1200,500)).mockReturnValueOnce(page(700,500)).mockReturnValueOnce(page(200,200))
    const result = await fetchExpenseSourceRows('2026-09-01')
    expect(result.ok && result.data.length).toBe(1200)
    expect(result.ok && result.data.filter(r => r.source === 'sms').length).toBe(600)
    supabaseMocks.from.mockReturnValueOnce(page(1200,500)).mockReturnValueOnce({ ...readQuery({ data:null,error:{message:'Sayfa kaybı'} }), gte:vi.fn().mockReturnThis() })
    expect((await fetchExpenseSourceRows('2026-09-01')).ok).toBe(false)
  })
  it('kısmi ekstre ödemelerini sayfalayıp kalan borcu eksik kanıtla hesaplamaz', async () => {
    const first = readQuery({ data: Array.from({ length: 500 }, (_, i) => ({ id: `z${999 - i}`, paid_at: '2026-10-01' })), error: null })
    const last = readQuery({ data: [{ id: 'a', paid_at: '2025-01-01' }], error: null })
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(last)
    const result = await fetchStatementPayments()
    expect(result.ok && result.data.length).toBe(501)
    expect(last.lt).toHaveBeenCalledWith('id', 'z500')
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(readQuery({ data: null, error: { message: 'Ağ hatası' } }))
    expect((await fetchStatementPayments()).ok).toBe(false)
  })
  it('500 açık ekstre sonrasını okur; sonraki sayfa hatasında eksik başarı sunmaz', async () => {
    const first = readQuery({ data: Array.from({ length: 500 }, (_, i) => ({ id: `z${999 - i}`, statement_date: '2026-10-01' })), error: null })
    const paid = readQuery({ data: [], error: null })
    const last = readQuery({ data: [{ id: 'a', statement_date: '2025-01-01' }], error: null })
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(paid).mockReturnValueOnce(last)
    const result = await fetchStatementArchives(120)
    expect(result.ok && result.data.length).toBe(501)
    expect(last.lt).toHaveBeenCalledWith('id', 'z500')
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(paid).mockReturnValueOnce(readQuery({ data: null, error: { message: 'Ağ hatası' } }))
    expect((await fetchStatementArchives(120)).ok).toBe(false)
  })
  it('abonelik taramasında varsayılan satır sınırını aşar; sonraki sayfa hatası eksik başarı sayılmaz', async () => {
    const query = (data: unknown[] | null, error: { message: string } | null = null) => ({
      ...readQuery({ data, error }), gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), range: vi.fn().mockResolvedValue({data,error}),
    })
    const first=query(Array.from({length:500},(_,i) => ({id:`e${i}`})))
    const second=query([{id:'last'}])
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(second)
    const result=await fetchSubscriptionExpenses('black','2026-05-01')
    expect(result.ok && result.data.length).toBe(501)
    expect(first.eq).toHaveBeenCalledWith('card_id','black')
    expect(first.gte).toHaveBeenCalledWith('spent_at','2026-05-01')
    expect(second.range).toHaveBeenCalledWith(500,999)
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(query(null,{message:'Hata'}))
    expect((await fetchSubscriptionExpenses('black','2026-05-01')).ok).toBe(false)
  })
  it.each([fetchRecentCardExpenses, fetchPostedInstallmentExpenses, fetchUncategorizedExpenses])('kart seçimi sorguya aktarılır', async (fetch) => {
    const query = readQuery({ data: [], error: null })
    supabaseMocks.from.mockReturnValue(query)
    expect((await fetch(20, 'selected-card')).ok).toBe(true)
    expect(query.eq).toHaveBeenCalledWith('card_id', 'selected-card')
  })

  it('500 eski taksit sonrasında gelecek taksitleri de yükler', async () => {
    const first = readQuery({ data: Array.from({ length: 500 }, (_, i) => ({ id: `old-${i}`, due_month: '2026-01-01', status: 'posted' })), error: null })
    const next = readQuery({ data: [{ id: 'future', due_month: '2027-01-01', status: 'scheduled' }], error: null })
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(next)
    const result = await fetchCardInstallments()
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Taksitler yüklenemedi')
    expect(result.data).toHaveLength(501)
    expect(result.data.at(-1)?.id).toBe('future')
    expect(next.lt).toHaveBeenCalledWith('id', 'old-499')
  })

  it('taksit sayfalarından biri hata verirse eksik toplamı başarı saymaz', async () => {
    const first = readQuery({ data: Array.from({ length: 500 }, (_, i) => ({ id: `old-${i}`, due_month: '2026-01-01' })), error: null })
    supabaseMocks.from.mockReturnValueOnce(first).mockReturnValueOnce(readQuery({ data: null, error: { message: 'Ağ hatası' } }))
    expect((await fetchCardInstallments()).ok).toBe(false)
  })

  it('ödenmiş ekstre geçmişi sınırı eski açık borcu gizlemez', async () => {
    const open = readQuery({ data: [{ id: 'old-open', statement_date: '2025-01-01' }], error: null })
    const paid = readQuery({ data: [{ id: 'new-paid', statement_date: '2026-10-01' }], error: null })
    supabaseMocks.from.mockReturnValueOnce(open).mockReturnValueOnce(paid)
    const result = await fetchStatementArchives(24)
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Ekstreler yüklenemedi')
    expect(result.data.map((row) => row.id)).toEqual(['new-paid', 'old-open'])
    expect(open.limit).toHaveBeenCalledWith(500)
    expect(paid.limit).toHaveBeenCalledWith(24)
  })
})

describe('cardsRepo.addCardExpense', () => {
  beforeEach(() => {
    supabaseMocks.rpc.mockReset()
  })

  const input = {
    cardId: 'card-1',
    amount: 125,
    description: 'Market',
    spentAt: '2026-06-15',
    category: 'Market',
    installmentCount: 1,
    status: 'posted' as const,
  }

  it('calls the canonical add_card_expense RPC signature', async () => {
    supabaseMocks.rpc.mockResolvedValue({ error: null })

    const result = await addCardExpense(input)

    expect(result.ok).toBe(true)
    expect(supabaseMocks.rpc).toHaveBeenCalledTimes(1)
    expect(supabaseMocks.rpc).toHaveBeenCalledWith('add_card_expense', {
      p_card_id: 'card-1',
      p_amount: 125,
      p_description: 'Market',
      p_spent_at: '2026-06-15',
      p_category: 'Market',
      p_installment_count: 1,
      p_status: 'posted',
      p_source: 'manual',
      p_source_event_id: null,
    })
  })

  it('kaynak verilmezse manual, verilirse geçileni gönderir', async () => {
    supabaseMocks.rpc.mockResolvedValue({ error: null })

    await addCardExpense({ ...input, source: 'statement_import' })

    expect(supabaseMocks.rpc).toHaveBeenCalledWith(
      'add_card_expense',
      expect.objectContaining({ p_source: 'statement_import' }),
    )
  })

  it('kaynak olay kimliğini canonical RPC imzasına geçirir', async () => {
    supabaseMocks.rpc.mockResolvedValue({ error: null })

    await addCardExpense({ ...input, source: 'sms', sourceEventId: 'sms-event-1' })

    expect(supabaseMocks.rpc).toHaveBeenCalledWith(
      'add_card_expense',
      expect.objectContaining({ p_source: 'sms', p_source_event_id: 'sms-event-1' }),
    )
  })

  it('araç etiketi düşse bile harcamayı ok döndürür ve hatayı uyarı olarak taşır', async () => {
    // Aksi halde kullanıcı "hiç kaydolmadı" sanıp tekrar gönderiyor ve manuel
    // kayıtta dedupe olmadığı için çift harcama oluşuyordu.
    supabaseMocks.rpc.mockResolvedValue({ data: { id: 'expense-1' }, error: null })
    const eq = vi.fn().mockResolvedValue({ error: { message: 'car_id yazılamadı' } })
    const update = vi.fn(() => ({ eq }))
    supabaseMocks.from.mockReset()
    supabaseMocks.from.mockReturnValue({ update })

    const result = await addCardExpense({ ...input, carId: 'car-1' })

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Harcama ok dönmeliydi')
    expect(result.data.carTagWarning).toContain('araca atanamadı')
    expect(eq).toHaveBeenCalledWith('id', 'expense-1')
  })

  it('RPC kayıt kimliği döndürmezse araç etiketi sessizce başarılı sayılmaz', async () => {
    supabaseMocks.rpc.mockResolvedValue({ data: null, error: null })

    const result = await addCardExpense({ ...input, carId: 'car-1' })

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Harcama ok dönmeliydi')
    expect(result.data.carTagWarning).toContain('kayıt kimliği dönmedi')
  })

  it('araç seçilmediyse uyarı üretmez', async () => {
    supabaseMocks.rpc.mockResolvedValue({ data: { id: 'expense-1' }, error: null })

    const result = await addCardExpense(input)

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Harcama ok dönmeliydi')
    expect(result.data.carTagWarning).toBeNull()
  })

  it('gider grubu etiketi hata verirse yazılmış harcamayı başarısız saymaz veya yeniden yazmaz', async () => {
    supabaseMocks.rpc.mockResolvedValue({ data: { id: 'expense-1' }, error: null })
    const eq = vi.fn().mockResolvedValue({ error: { message: 'Etiket yazılamadı' } })
    supabaseMocks.from.mockReturnValue({ update: vi.fn(() => ({ eq })) })
    const result = await addCardExpense({ ...input, contextId: 'context-1' })
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Harcama zaten yazıldı')
    expect(result.data.contextTagWarning).toContain('Tekrar harcama ekleme')
    expect(supabaseMocks.rpc).toHaveBeenCalledTimes(1)
    expect(eq).toHaveBeenCalledWith('id', 'expense-1')
  })

  it('does not retry the retired legacy RPC signature on missing capability', async () => {
    supabaseMocks.rpc.mockResolvedValue({
      error: { code: 'PGRST202', message: 'Could not find the function public.add_card_expense in the schema cache' },
    })

    const result = await addCardExpense(input)

    expect(supabaseMocks.rpc).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(false)
    if (result.ok) throw new Error('Expected missing capability error')
    expect(result.error.type).toBe('missing-capability')
    expect(result.error.code).toBe('PGRST202')
  })
})

describe('cardsRepo import source-event RPC contracts', () => {
  beforeEach(() => {
    supabaseMocks.rpc.mockReset()
    supabaseMocks.rpc.mockResolvedValue({ error: null })
  })

  it('planned payment importunda olay kimliği ve import kaynağını gönderir', async () => {
    await payPaymentFromCardImport({
      paymentId: 'payment-1',
      sourceCardId: 'card-1',
      amount: 250,
      spentAt: '2026-08-02',
      sourceEventId: 'pdf-hash:4',
      source: 'movement_import',
    })

    expect(supabaseMocks.rpc).toHaveBeenCalledWith('pay_payment_from_card_import', {
      p_payment_id: 'payment-1',
      p_source_card_id: 'card-1',
      p_paid_amount: 250,
      p_spent_at: '2026-08-02',
      p_source_event_id: 'pdf-hash:4',
      p_source: 'movement_import',
    })
  })

  it('taksit devrinde olay kimliğini gönderir', async () => {
    await recordCardInstallmentCarryover({
      cardId: 'card-1',
      description: 'Telefon',
      installmentAmount: 100,
      totalInstallments: 3,
      paidInstallments: 1,
      nextDueDate: '2026-08-02',
      category: 'Alışveriş',
      sourceEventId: 'request-1',
    })

    expect(supabaseMocks.rpc).toHaveBeenCalledWith('record_card_installment_carryover', {
      p_card_id: 'card-1',
      p_description: 'Telefon',
      p_installment_amount: 100,
      p_total_installments: 3,
      p_paid_installments: 1,
      p_next_due_month: '2026-08-02',
      p_category: 'Alışveriş',
      p_source_event_id: 'request-1',
    })
  })
})

describe('cardsRepo statement installment read safety', () => {
  beforeEach(() => {
    supabaseMocks.from.mockReset()
  })

  it('loads the statement marker needed to label historical mismatches', async () => {
    const eq = vi.fn().mockResolvedValue({ data: [], error: null })
    const select = vi.fn(() => ({ eq }))
    supabaseMocks.from.mockReturnValue({ select })

    const result = await fetchCardInstallmentMatchRows('card-1')

    expect(result.ok).toBe(true)
    expect(supabaseMocks.from).toHaveBeenCalledWith('card_installments')
    expect(select).toHaveBeenCalledWith(
      'id, card_expense_id, due_month, amount, status, description, installment_no, installment_count, statement_archive_id',
    )
    expect(eq).toHaveBeenCalledWith('card_id', 'card-1')
  })

})

describe('cardsRepo statement replacement contract', () => {
  it('PDF snapshotını tek atomik RPC çağrısına taşır', async () => {
    supabaseMocks.rpc.mockReset()
    supabaseMocks.rpc.mockResolvedValue({ data: { importedCount: 1 }, error: null })

    const result = await replaceCardStatementImport({
      cardId: 'card-1',
      statementDate: '2026-08-05',
      dueDate: '2026-08-15',
      bankAmount: 100,
      actions: [{
        kind: 'expense',
        amount: 100,
        spentAt: '2026-08-01',
        installmentCount: 1,
        description: 'Market',
        category: 'Market',
        sourceEventId: 'pdf:1',
      }],
    })

    expect(result.ok).toBe(true)
    expect(supabaseMocks.rpc).toHaveBeenCalledWith('replace_card_statement_import', {
      p_card_id: 'card-1',
      p_statement_date: '2026-08-05',
      p_due_date: '2026-08-15',
      p_bank_amount: 100,
      p_actions: [expect.objectContaining({ kind: 'expense', sourceEventId: 'pdf:1' })],
    })
  })
})

describe('cardsRepo.setProvisionInstallments', () => {
  function mockUpdateChain() {
    const statusEq = vi.fn().mockResolvedValue({ error: null })
    const idEq = vi.fn(() => ({ eq: statusEq }))
    const update = vi.fn(() => ({ eq: idEq }))
    supabaseMocks.from.mockReturnValue({ update })
    return { update, idEq, statusEq }
  }

  beforeEach(() => {
    supabaseMocks.from.mockReset()
  })

  it('yalnız provizyon satırında taksit adedini ve bölünmüş tutarı yazar', async () => {
    const { update, idEq, statusEq } = mockUpdateChain()

    const result = await setProvisionInstallments('expense-1', 300, 3)

    expect(result.ok).toBe(true)
    expect(supabaseMocks.from).toHaveBeenCalledWith('card_expenses')
    expect(update).toHaveBeenCalledWith({ installment_count: 3, installment_amount: 100 })
    expect(idEq).toHaveBeenCalledWith('id', 'expense-1')
    expect(statusEq).toHaveBeenCalledWith('status', 'provision')
  })

  it('tek çekimde taksit tutarı toplam tutara eşittir', async () => {
    const { update } = mockUpdateChain()

    await setProvisionInstallments('expense-1', 249.9, 1)

    expect(update).toHaveBeenCalledWith({ installment_count: 1, installment_amount: 249.9 })
  })

  it('taksit adedini 1..36 aralığına sıkıştırır', async () => {
    const { update } = mockUpdateChain()

    await setProvisionInstallments('expense-1', 120, 99)

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ installment_count: 36 }))
  })
})

describe('cardsRepo Data Health metadata contract', () => {
  it('sends only user-confirmed metadata and the optimistic row version', async () => {
    supabaseMocks.rpc.mockReset()
    supabaseMocks.rpc.mockResolvedValue({ data: null, error: null })

    const result = await updateCardExpenseHealthMetadata({
      expenseId: 'expense-1',
      description: 'Market alışverişi',
      category: 'Market',
      expectedUpdatedAt: '2026-08-03T08:00:00.000Z',
    })

    expect(result.ok).toBe(true)
    expect(supabaseMocks.rpc).toHaveBeenCalledWith(
      'update_card_expense_health_metadata',
      {
        p_expense_id: 'expense-1',
        p_description: 'Market alışverişi',
        p_category: 'Market',
        p_expected_updated_at: '2026-08-03T08:00:00.000Z',
      },
    )
  })
})

it('kart karşılaştırması son kimlikten devam eder ve eksik sayfayla başarı dönmez', async () => {
  const page = Array.from({length:500}, (_,i) => ({id:String(1500-i)}))
  const lt = vi.fn().mockResolvedValueOnce({data:[{id:'1000'}],error:null}).mockResolvedValueOnce({data:null,error:{message:'offline'}})
  const chain = {select:vi.fn().mockReturnThis(), eq:vi.fn().mockReturnThis(), order:vi.fn().mockReturnThis(),
    limit:vi.fn(() => ({data:page,error:null,lt}))}
  supabaseMocks.from.mockReturnValue(chain)
  const rows = await fetchCardExpenseMatchRows('card')
  expect(rows.ok && rows.data.length).toBe(501)
  expect(lt).toHaveBeenCalledWith('id','1001')
  expect((await fetchCardExpenseMatchRows('card')).ok).toBe(false)
})
