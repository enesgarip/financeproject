import { expect, test } from '@playwright/test'
import { base, mockApp, tables } from './audit-fixtures'

for (const width of [375, 1440]) {
  test(`Hesaplarım en sık kullanılan üç kartı önce gösterir (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    const cards = ['Yedek', 'Seyahat', 'Market', 'Günlük'].map((card_name, i) =>
      ({ ...tables.cards[2], id: 'card-' + i, card_name }))
    const purchase = (index: number, spent_at = '2026-10-26', status = 'posted') => ({
      ...base, card_id: cards[index].id, spent_at, status, description: 'Alışveriş',
      amount: index === 1 ? 5000 : 20, installment_count: index === 1 ? 12 : 1, category: 'Diğer',
    })
    const expenses = [
      purchase(0, '2026-07-28'), purchase(0, '2026-10-27'),
      purchase(0, '2026-10-24', 'cancelled'), purchase(0, '2026-10-25', 'provision'),
      purchase(1), purchase(2), purchase(2, '2026-07-29'),
      purchase(3), purchase(3, '2026-10-21'), purchase(3, '2026-10-22'),
    ]
    await mockApp(page, 'light', { cards, card_expenses: expenses.map((row, i) => ({ ...row, id: String(i) })) })
    await page.goto('/?v2=1&bolum=hesaplar')
    await page.clock.resume()
    const names = page.locator('.v-plastic .v-card-debt > span')
    await expect(names).toHaveText(['Günlük', 'Market', 'Seyahat'])
    await page.getByRole('button', { name: '1 kart daha göster' }).click()
    await expect(names).toHaveText(['Günlük', 'Market', 'Seyahat', 'Yedek'])
  })
}
