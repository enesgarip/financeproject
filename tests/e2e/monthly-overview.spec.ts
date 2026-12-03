import { expect, test } from '@playwright/test'
import { base, mockApp, now } from './audit-fixtures'

const expense = (id: string, description: string, category: string, amount: number, extra: Record<string, unknown> = {}) => ({
  ...base, id, card_id: 'credit-1', statement_archive_id: null, current_settlement_id: null, source: 'manual',
  spent_at: '2026-10-24', amount, description, category, installment_count: 1, installment_amount: amount, status: 'posted', posted_at: now, ...extra,
})
const bill = (id: string, title: string, amount: number, extra: Record<string, unknown> = {}) => ({
  ...base, id, title, category: 'Fatura', amount, amount_status: 'exact', due_date: '2026-10-28', status: 'bekliyor', payment_method: 'manual',
  recurrence: 'monthly', recurrence_day: 28, recurrence_end_date: null, auto_source_card_id: null, ...extra,
})
const monthlyData = {
  card_expenses: [expense('market-1', 'Migros', 'Market', 3600), expense('market-2', 'BİM', 'Market', 2400, { card_id: 'bank-1' }), expense('market-3', 'A101', 'Market', 2400),
    expense('food-1', 'Lokanta', 'Yeme & İçme', 3000), expense('food-2', 'Kahve', 'Yeme & İçme', 2100),
    expense('electric-exp', 'Elektrik', 'Fatura', 1250), expense('internet-exp', 'İnternet', 'Fatura', 650),
    expense('fuel', 'Akaryakıt', 'Ulaşım', 2500), expense('bus', 'Ulaşım kartı', 'Ulaşım', 300),
    expense('shopping', 'Ev alışverişi', 'Alışveriş', 3500), expense('health', 'Sağlık harcaması', 'Sağlık', 1500),
    expense('previous', 'Geçen ayın alışverişi', 'Market', 16000, { spent_at: '2026-09-20' }),
    expense('provision', 'Bekleyen alışveriş', 'Market', 9999, { status: 'provision' }),
  ],
  payments: [bill('water', 'Su faturası', 450), bill('gas', 'Doğalgaz', 900, { due_date: '2026-10-30', recurrence_day: 30, amount_status: 'estimated' }),
    bill('electric', 'Elektrik', 1250, { due_date: '2026-11-15', recurrence_day: 15, payment_method: 'bank_auto', auto_source_card_id: 'credit-1' }),
    bill('internet', 'İnternet', 650, { due_date: '2026-11-20', recurrence_day: 20, payment_method: 'bank_auto', auto_source_card_id: 'credit-1' }),
  ],
  transaction_history: ['electric', 'internet'].map((id, i) => ({ ...base, id: `receipt-${id}`, occurred_at: now, type: 'payment', title: `${id} eşleşti`, amount: i ? 650 : 1250,
    source_table: 'payments', source_id: id, source_event_id: null, matched_card_expense_id: `${id}-exp`, payment_due_date: `2026-10-${i ? '20' : '15'}` })),
}

for (const [width, theme] of [[320, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`aylık harcama, kategori ve faturalar ${width}px görünümünde birlikte çalışır`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await mockApp(page, theme, monthlyData)
    await page.goto('/')
    const spending = page.getByRole('region', { name: 'Aylık harcama özeti', exact: true })
    const bills = page.getByRole('region', { name: 'Bu ayın faturaları ve abonelikleri', exact: true })
    await expect(spending.getByText('Bu ayki kayıtlı harcamam', { exact: true })).toBeInViewport()
    await expect(spending.getByText('23.200,00 ₺', { exact: true })).toBeVisible()
    await expect(spending.getByText('8.400,00 ₺', { exact: true })).toBeVisible()
    await expect(bills.getByText('2 bekleyen', { exact: true })).toBeVisible()
    await expect(bills.getByText('2 ödendi / eşleşti', { exact: true })).toBeVisible()
    await expect(bills.getByText('1.350,00 ₺', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.evaluate(async () => { await document.fonts.ready })
    await page.screenshot({ path: testInfo.outputPath('aylik-ozet.png'), fullPage: true, animations: 'disabled' })
    await spending.locator('summary').filter({ hasText: 'Market' }).click()
    await expect(spending.getByText('Migros', { exact: true })).toBeVisible()
    await spending.locator('summary').filter({ hasText: 'Market' }).click()
    await spending.getByRole('button', { name: 'Diğer 1 kategoriyi göster' }).click()
    await expect(spending.getByText('Sağlık', { exact: true })).toBeVisible()
    await spending.getByRole('combobox', { name: 'Harcama ayı' }).selectOption('2026-09')
    await expect(spending.getByText('16.000,00 ₺').first()).toBeVisible()
    // Faturalar kendi açık cari ay etiketini korur; geçmiş ay için ödeme durumu uydurulmaz.
    await expect(bills.getByText('Ekim 2026', { exact: true })).toBeVisible()
    await spending.getByRole('link', { name: 'Ayrıntılı analiz' }).click()
    await expect(page.getByRole('combobox', { name: 'Görünüm', exact: true })).toHaveValue('calendar')
    await expect(page.getByRole('combobox', { name: 'Dönem', exact: true })).toHaveValue('2026-09')
    expect(errors).toEqual([])
  })
}

test('faturadan ödeme formu açılır, gizlilik bütün harcama yüzeylerini kapatır', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApp(page, 'light', monthlyData)
  await page.goto('/')
  const spending = page.getByRole('region', { name: 'Aylık harcama özeti', exact: true })
  await expect(spending.getByText('23.200,00 ₺', { exact: true })).toBeVisible()
  await spending.getByRole('link', { name: 'Fatura ve aboneliklerime git' }).click()
  const bills = page.getByRole('region', { name: 'Bu ayın faturaları ve abonelikleri', exact: true })
  await bills.getByRole('button', { name: 'Ödeme kaydet — Su faturası' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('Su faturası')
  await page.getByRole('dialog').getByRole('button', { name: 'Kapat', exact: true }).click()
  await page.getByRole('button', { name: 'Tutarları gizle', exact: true }).click()
  await expect(spending).not.toContainText('23.200,00')
  await expect(spending).not.toContainText('8.400,00')
  await expect(bills).not.toContainText('1.350,00')
  expect(await spending.locator('[style*="width"]').count()).toBe(0)
})

test('harcama geçmişi hatası aylık toplam yerine doğrulama hatası gösterir', async ({ page }) => {
  await mockApp(page, 'light', monthlyData)
  await page.route('**/rest/v1/card_expenses?*', route => route.fulfill({ status: 500, json: { message: 'Sentetik okuma hatası' } }))
  await page.goto('/')
  const spending = page.getByRole('region', { name: 'Aylık harcama özeti', exact: true })
  await expect(spending.getByRole('alert')).toContainText('Harcama geçmişi yüklenemedi')
  await expect(spending).not.toContainText('23.200,00')
  await expect(spending).not.toContainText('0,00 ₺')
})
