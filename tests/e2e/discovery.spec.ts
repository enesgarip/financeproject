import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { mockApp, tables } from './audit-fixtures'

for (const width of [320, 390, 1440]) {
  test(`Denge yerleşim taraması ${width}px`, async ({ page }) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width, height: 850 })
    await mockApp(page, width === 390 ? 'dark' : 'light', {
      cards: [...tables.cards, { ...tables.cards[2], id: 'long-card',
        card_name: 'UzunKartAdı'.repeat(5), debt_amount: 1234567.89 }],
    })
    for (const section of ['bugun', 'hesaplar', 'plan', 'portfoy']) {
      await page.goto('/?v2=1&bolum=' + section)
      await page.clock.resume()
      await expect(page.locator('main .v-heading').first()).toBeVisible({ timeout: 30000 })
      if (section === 'hesaplar') await expect(page.getByText('UzunKartAdı'.repeat(5)).first()).toBeVisible()
      const issues = await page.evaluate(async () => {
        await document.fonts.ready
        const overflow = (selector: string) => Array.from(document.querySelectorAll(selector))
          .some(el => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        return {
          heading: overflow('main .v-tile .v-heading'),
          debt: overflow('main .v-plastic summary > .v-card-debt'),
          page: document.documentElement.scrollWidth > innerWidth + 1,
        }
      })
      if (process.env.DENGE_LAYOUT_SCAN === '1') {
        writeFileSync(`layout-${width}-${section}.json`, JSON.stringify(issues))
      }
      if (process.env.DENGE_LAYOUT_SCAN !== "1") expect.soft(Object.values(issues).some(Boolean), section + ' ' + JSON.stringify(issues)).toBe(false)
    }
  })
}
