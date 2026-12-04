import { expect, test } from '@playwright/test'
import { base, mockApp, tables } from './audit-fixtures'

test('varlık etiketi kaydedilir ve altın defterinde de finansal alanlara dokunmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const gold = { ...tables.assets[0], ...base, id: 'gold-label', name: 'Altın birikimim', category: 'Altın', source: 'gold_ledger', estimated_value_try: 5000, amount: 10, unit: 'gram', usage_label: null as string | null }
  await mockApp(page, 'light', { assets: [gold] })
  await page.route('**/rest/v1/assets?**', async route => {
    if (route.request().method() !== 'PATCH') return route.fallback()
    const payload = route.request().postDataJSON()
    if (!('usage_label' in payload)) return route.fallback()
    expect(payload).toEqual({ usage_label: 'emergency' })
    gold.usage_label = 'emergency'
    await route.fulfill({ json: gold })
  })
  await page.goto('/varliklar?view=records')
  const label = page.getByRole('combobox', { name: 'Altın birikimim kullanım amacı' })
  await expect(label).toHaveValue('', { timeout: 20000 })
  await label.selectOption('emergency')
  await expect(label).toBeEnabled()
  await expect(label).toHaveValue('emergency')
  await page.reload()
  await expect(label).toHaveValue('emergency')
  expect(gold.amount).toBe(10)
  expect(gold.estimated_value_try).toBe(5000)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
