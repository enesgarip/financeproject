import { expect as baseExpect, test } from '@playwright/test'
import { bank, base, mockApp, tables } from './audit-fixtures'

test.use({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 390, height: 844 } })
test.setTimeout(60_000)

const expect = baseExpect.configure({ timeout: 15_000 })
const credit = { ...tables.cards[2], current_period_spending: 0, debt_amount: 0 }

test('F01 · maaş gününde bakiye ikinci kez artmaz ve ertesi günün açığı görünür', async ({ page }) => {
  await mockApp(page, 'light', {
    cards: [{ ...bank, current_balance: 51000 }], assets: [], kasa_buckets: [],
    payments: [{ ...tables.payments[0], title: 'Öğrenim ücreti', amount: 55000, due_date: '2026-11-03', recurrence: 'none', recurrence_day: null }],
  })
  await page.clock.setFixedTime(new Date('2026-11-02T12:00:00+03:00'))
  await page.goto('/?v2=1')
  await expect(page.getByRole('link', { name: /03 Kas 2026 için nakit açığı riski/ })).toBeVisible()
  await page.goto('/?v2=1&bolum=plan')
  await expect(page.getByText(/Bugünkü bakiyede varsayılır/)).toBeVisible()
  await page.getByRole('button', { name: /^02 Kas 2026,/ }).click()
  await expect(page.locator('.v-day-total')).toContainText('51.000,00 ₺')
  await page.getByRole('button', { name: /^03 Kas 2026,/ }).click()
  await expect(page.locator('.v-day-total')).toContainText('−4.000,00 ₺')
})

test('F02 ve F06 · arşivsiz kartta Planım ve Kartlar aynı asgariyi ve seçilen ödeme tutarını gösterir', async ({ page }) => {
  await mockApp(page, 'dark', {
    cards: [bank, { ...credit, credit_limit: 60000, statement_day: 20, due_day: 30, statement_debt_amount: 10000, debt_amount: 10000 }],
    payments: [], salary_history: [],
  })
  for (const [path, label] of [
    ['/?v2=1&bolum=plan', 'Örnek kart ekstre borcu'],
    ['/kartlar?v2=1&section=kartlar&card=credit-1', 'Borç ödemesi kaydet'],
  ]) {
    await page.goto(path)
    await page.getByRole('button', { name: label }).click()
    const drawer = page.getByRole('dialog')
    const amount = drawer.getByLabel(/^Ödeme tutarı/)
    await drawer.getByRole('button', { name: /Tahmini asgari tutar \(4.000,00 ₺\)/ }).click()
    await expect(drawer).toContainText('Güncel işlem tutarı: 4.000,00 ₺')
    await drawer.getByRole('button', { name: /^Tamamı/ }).click()
    await expect(drawer).toContainText('Güncel işlem tutarı: 10.000,00 ₺')
    await amount.fill('1234,56')
    await drawer.getByRole('combobox', { name: 'Ödemenin yapıldığı hesap' }).selectOption(bank.id)
    await expect(drawer).toContainText('Güncel işlem tutarı: 1.234,56 ₺')
    await drawer.getByRole('button', { name: 'Kontrol et' }).click()
    const review = page.getByRole('alertdialog')
    await expect(review).toContainText('1.234,56 ₺')
    await expect(review).toContainText('18.765,44 ₺')
    await review.getByRole('button', { name: 'Düzenle' }).click()
    await expect(review).toBeHidden()
  }
})

test('F03 · kartla ödenen fatura ve ekstre tek nakit çıkışı olarak acil fon hedefini belirler', async ({ page }) => {
  await mockApp(page, 'light', {
    cards: [bank, { ...credit, statement_day: 15, due_day: 25 }], kasa_buckets: [],
    savings_goals: [{ ...tables.savings_goals[0], target_amount: 0, name: 'Acil fon', target_anchor: 'expense_months', target_anchor_months: 6 }],
    payments: [{ ...tables.payments[0], title: 'Kasko', amount: 1000, recurrence: 'none', status: 'ödendi', due_date: '2026-09-10' }],
    transaction_history: [
      { ...base, id: 'tx1', type: 'payment', source_table: 'payments', source_id: 'payment-1', amount: 1000, title: 'Kasko odendi', occurred_at: '2026-09-10T13:00:00Z' },
      { ...base, id: 'tx2', type: 'payment', source_table: 'card_statement_archives', source_id: 'a', amount: 1000, title: 'Ekstre ödendi', occurred_at: '2026-09-20T13:00:00Z' },
    ],
    card_expenses: [{
      ...base, id: 'exp', card_id: 'credit-1', description: 'Kasko', category: 'Diğer', amount: 1000, status: 'posted',
      source: 'payment_auto', source_event_id: 'payment:payment-1:20260910130000000000', spent_at: '2026-09-10', installment_count: 1, statement_archive_id: 'a',
    }],
    card_statement_archives: [{ ...base, id: 'a', card_id: 'credit-1', statement_date: '2026-09-15', due_date: '2026-09-25', statement_debt_amount: 1000, status: 'paid', paid_at: '2026-09-20T13:00:00Z' }],
  })
  await page.goto('/odemeler/hedefler?v2=1#birikim-hedefleri')
  await expect(page.getByText('Acil fon', { exact: true })).toBeVisible()
  await expect(page.getByText('Birikim / hedef: 1.000,00 ₺ / 6.000,00 ₺')).toBeVisible()
})

test('F04 · kanıtlı SMS ve PDF çifti Market bütçesinden yalnız 500 TL tüketir', async ({ page }) => {
  const sms = {
    ...base, id: 'sms', card_id: 'credit-1', spent_at: '2026-10-01', amount: 500, status: 'posted', description: 'MAVİ MARKET',
    category: 'Market', installment_count: 1, source: 'sms', created_at: '2026-10-01T13:00:00Z', current_settlement_id: 'cs', statement_archive_id: null,
  }
  const pdf = { ...sms, id: 'pdf', source: 'statement_import', created_at: '2026-10-11T13:00:00Z', statement_archive_id: 'a', current_settlement_id: null }
  await mockApp(page, 'dark', {
    cards: [bank, { ...credit, statement_day: 10, due_day: 20 }], card_expenses: [sms, pdf],
    card_statement_archives: [{ ...base, id: 'a', card_id: 'credit-1', status: 'paid', statement_date: '2026-10-10', statement_debt_amount: 500, reconciled_bank_amount: 500 }],
    budgets: [{ ...base, id: 'b', month: '2026-10-01', category: 'Market', limit_amount: 800, limit_anchor: 'manual' }],
  })
  await page.goto('/odemeler/hedefler?v2=1#ay-butcesi')
  await expect(page.getByText('500,00 / 800,00 ₺')).toBeVisible()
  await expect(page.getByText(/Limit .* aşıldı/)).toHaveCount(0)
  await page.goto('/analiz/detay?v2=1')
  await page.getByRole('button', { name: 'Kategori', exact: true }).click()
  await page.getByRole('combobox', { name: 'Görünüm', exact: true }).selectOption('calendar')
  const category = page.locator('summary').filter({ hasText: 'Market' })
  await expect(category).toContainText('500,00 ₺')
  await category.click()
  await expect(page.getByText('Bütçe kullanımı: 500,00 ₺ / 800,00 ₺')).toBeVisible()
  await expect(page.getByText('Kalan: 300,00 ₺')).toBeVisible()
})

test('F05 · taksit karta yansıdığında nakit korunur, son ödeme gününde azalır', async ({ page }) => {
  await mockApp(page, 'light', {
    cards: [{ ...bank, current_balance: 4000 }, { ...credit, statement_day: 27, due_day: 30, debt_amount: 5000 }],
    payments: [], salary_history: [], assets: [], kasa_buckets: [],
    card_installments: [{ ...base, id: 'i', card_id: 'credit-1', installment_no: 2, installment_count: 2, due_month: '2026-10-27', amount: 5000, description: 'Dizüstü taksiti', category: 'Diğer', status: 'scheduled' }],
  })
  await page.goto('/?v2=1&bolum=plan')
  await page.getByRole('button', { name: /^27 Eki 2026,.*karta yansır/ }).click()
  await expect(page.locator('.v-day-total')).toContainText('4.000,00 ₺')
  await page.getByRole('button', { name: /^30 Eki 2026,.*çıkış/ }).click()
  await expect(page.locator('.v-day-total')).toContainText('−1.000,00 ₺')
  await expect(page.getByText(/Tahmini ekstre çıkışı/)).toBeVisible()
})
