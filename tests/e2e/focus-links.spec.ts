import { expect, test } from '@playwright/test'
import { mockApp, tables } from './audit-fixtures'

for (const width of [390, 1366]) {
  test('Bugün önerisi ve menü aynı provizyon listesini açar · '+width, async ({page}) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width, height: 800 })
    const cards = tables.cards.map(c => c.card_type === 'kredi_karti' ? { ...c, provision_amount: 120 } : c)
    await mockApp(page, 'light', { cards, payments: [] })
    await page.goto('/?v2=1')
    await page.clock.resume()
    await page.getByRole('link', { name: /provizyon bekliyor/i }).click()
    const heading = page.getByRole('heading', { name: 'Bekleyen provizyonlar', exact: true })
    await expect(heading).toBeVisible()
    await expect(page.getByText('Tüm kartlar', {exact:true}).first()).toBeVisible()
    const menu = page.getByRole('dialog', {name:'Menü ve tercihler'})
    for (const [label, title] of [['Ekstreler','Ekstre dökümü'], ['Taksitler','Gelecek taksitlerin dökümü'], ['Provizyonlar','Bekleyen provizyonlar']]) {
      await page.getByRole('button', {name:'Menü ve tercihler'}).click()
      await menu.getByRole('link', {name:label,exact:true}).click()
      await expect(page.getByRole('heading', { name:title, exact:true }).first()).toBeVisible()
    }
  })
}
