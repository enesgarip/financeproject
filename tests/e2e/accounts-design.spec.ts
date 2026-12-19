import { expect, test } from '@playwright/test'
import { bank, base, mockApp, now, tables } from './audit-fixtures'

const portfolio = {
  cards: [
    { ...bank, card_name: 'Günlük hesabım', current_balance: 26450, iban: 'TR330006100519786457841326', is_favorite: true },
    { ...bank, id: 'bank-2', card_name: 'Birikim hesabım', bank_name: 'Garanti', current_balance: 8750 },
    { ...bank, id: 'cash', card_name: 'Cüzdanım', bank_name: 'Nakit', account_kind: 'cash', current_balance: 1250 },
    { ...tables.cards[2], card_name: 'Ana kredi kartım', debt_amount: 20900, statement_debt_amount: 7800, current_period_spending: 12450, provision_amount: 650, credit_limit: 100000, limit_group_name: 'Ortak limit', is_favorite: true },
    { ...tables.cards[2], id: 'credit-2', card_name: 'Günlük alışveriş kartı', bank_name: 'Garanti', debt_amount: 6770, statement_debt_amount: 0, current_period_spending: 6350, provision_amount: 420, credit_limit: 90000, limit_group_name: 'Ortak limit' },
  ],
  card_statement_archives: [{ ...base, id: 'statement', card_id: 'credit-1', period_year: 2026, period_month: 10, statement_date: '2026-10-24', due_date: '2026-11-04', statement_debt_amount: 7800, minimum_payment_amount: 1560, status: 'open', paid_at: null }],
  card_expenses: [
    { ...base, id: 'expense-bank', card_id: 'bank-1', description: 'Hesaptan market alışverişi', amount: 1000, category: 'Market', spent_at: '2026-10-24', status: 'posted', source: 'manual', installment_count: 1, installment_amount: 1000, statement_archive_id: null, posted_at: now },
    { ...base, id: 'expense-credit', card_id: 'credit-1', description: 'Kartla market alışverişi', amount: 500, category: 'Market', spent_at: '2026-10-25', status: 'posted', source: 'manual', installment_count: 1, installment_amount: 500, statement_archive_id: null, posted_at: now },
  ],
}

for (const [width, theme] of [[320, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`hesap ve kart yüzeyleri ile kaynağa özel aylık analiz ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await mockApp(page, theme, portfolio)
    await page.goto('/kartlar')
    const accounts = page.getByRole('region', { name: 'Hesaplar ve nakit özeti' })
    await expect(accounts).toContainText('36.450,00', { timeout: 20000 })
    const daily = page.getByRole('button', { name: 'Günlük hesabım hesap ayrıntıları', exact: true })
    await expect(daily).toBeVisible()
    if (width >= 760) {
      const next = page.locator('[data-card-id]').nth(1).getByRole('button').first()
      expect((await daily.boundingBox())!.y).toBe((await next.boundingBox())!.y)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.evaluate(async () => { await document.fonts.ready })
    await page.screenshot({ path: testInfo.outputPath('hesaplar.png'), animations: 'disabled' })
    const dailyActions = page.locator('[data-card-id]').filter({ has: daily })
    await dailyActions.getByRole('button', { name: 'Para geldi', exact: true }).click()
    const movement = page.getByRole('dialog', { name: 'Para girişi kaydet', exact: true })
    await expect(movement).toContainText('Günlük hesabım')
    await movement.getByRole('button', { name: 'Kapat', exact: true }).click()
    await daily.click()
    await expect(page.getByRole('group', { name: 'Hesap işlemleri', exact: true }).getByRole('button')).toHaveCount(3)
    await expect(page.getByRole('heading', { name: 'Günlük hesabım', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('hesap-detayi.png'), animations: 'disabled' })
    await page.getByRole('link', { name: 'Bu ayın kategori harcamalarını gör', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Kart', exact: true })).toHaveValue('bank-1')
    await expect(page.getByRole('combobox', { name: 'Görünüm', exact: true })).toHaveValue('calendar')
    await expect(page.getByRole('combobox', { name: 'Dönem', exact: true })).toHaveValue('2026-10')
    await page.goto('/kartlar?section=kartlar')
    const credit = page.getByRole('button', { name: 'Ana kredi kartım kart ayrıntıları', exact: true })
    await expect(credit).toContainText('7.800,00')
    await expect(credit).toContainText('20.900,00')
    await expect(credit).toContainText('Toplam kart yükü')
    await expect(credit).toContainText('Son ödeme tarihi')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('kartlar.png'), animations: 'disabled' })
    await credit.click()
    await expect(page.getByRole('region', { name: 'Ekstre ve ödeme', exact: true }).getByRole('button', { name: 'Ekstre ödemesi kaydet', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Kart yükü ve limit', exact: true })).toContainText('20.900,00')
    await expect(page.getByRole('region', { name: 'Seçilen bilgi dökümü' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Son hareketler ve dönem özeti', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('kart-detayi.png'), animations: 'disabled' })
    await expect(page.getByText('Bu ayın kategori harcamalarını gör')).not.toBeVisible()
    await page.getByRole('button', { name: 'Son hareketler ve dönem özeti' }).click()
    await expect(page.getByRole('region', { name: 'Ekstre ve ödeme' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Bu ayın kategori harcamalarını gör', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Kart', exact: true })).toHaveValue('credit-1')
    await expect(page.getByRole('combobox', { name: 'Görünüm', exact: true })).toHaveValue('calendar')
    await page.goto('/kartlar?section=kartlar')
    await page.getByRole('button', { name: 'Tutarları gizle', exact: true }).click()
    await expect(credit).not.toContainText(/7\.800|20\.900|650,00/)
    await expect(credit).toContainText('••••')
    expect(errors).toEqual([])
  })
}
