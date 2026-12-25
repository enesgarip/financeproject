import { expect, test } from '@playwright/test'
import { mockApp } from './audit-fixtures'

// Headless Chromium varsayılan olarak yer kaplayan çubuğu gizliyor.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

for (const theme of ['light', 'dark']) {
  test('V2 · menü ve arama sayfayı kaydırmaz · ' + theme, async ({ page }) => {
    test.setTimeout(90000)
    await page.setViewportSize({ width: 1366, height: 680 })
    await mockApp(page, theme)
    await page.goto('/?v2=1')
    await page.clock.resume()
    await expect(page.locator('.v-hero')).toBeVisible({ timeout: 20000 })
    await page.evaluate(async () => { await document.fonts.ready })
    await page.evaluate(() => window.scrollTo(0, 160))
    const header = page.locator('.v-top')
    const before = await header.boundingBox()
    const scroll = await page.evaluate(() => scrollY)
    expect(scroll).toBeGreaterThan(0)
    const menu = page.getByRole('button', { name: 'Menü ve tercihler' })
    await menu.click()
    const search = page.getByLabel('Menüde ara')
    const position = await search.boundingBox()
    expect(await header.boundingBox()).toEqual(before)
    await search.fill('maas')
    await expect(page.getByRole('navigation', { name: 'Menü sonuçları' }).getByRole('link')).toHaveCount(1)
    expect(await search.boundingBox()).toEqual(position)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(menu).toBeFocused()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll)
    await page.getByRole('button', { name: 'Ara ve keşfet' }).click()
    await expect(page.getByRole('searchbox')).toBeVisible()
    expect(await header.boundingBox()).toEqual(before)
    await page.keyboard.press('Escape')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll)
    expect(await header.boundingBox()).toEqual(before)
    await menu.click()
    await search.fill('karşılaştırma')
    await page.keyboard.press('Enter')
    await expect(page.locator('.v-compare')).toBeVisible()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    expect(await header.boundingBox()).toEqual(before)
  })
}

test('V2 · 320 pikselde sistem çubuğu yatay taşmaya neden olmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await mockApp(page, 'light')
  await page.goto('/?v2=1')
  await expect(page.locator('.v-hero')).toBeVisible({ timeout: 20000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
