import axe from "axe-core"
import { expect, test } from '@playwright/test'
import { base, mockApp, now } from './audit-fixtures'

test('U01 · Bugün favorileri ilgili aylık başlığa odaklanır', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApp(page, 'light')
  await page.goto('/?v2=1')
  await page.getByText('Bugünü düzenle').click()
  await page.getByLabel('1. favori').selectOption('monthly')
  await page.getByLabel('2. favori').selectOption('bills')
  await page.reload()
  for (const [label, id] of [['Aylık özet', 'aylik-harcamalar'], ['Faturalar', 'aylik-faturalar']]) {
    const shortcut = page.locator('.v-actions').getByRole('link', { name: label, exact: true })
    await expect(shortcut).toBeInViewport()
    await shortcut.click()
    const section = page.locator('#' + id)
    await expect(section).toBeFocused()
    await expect(section.locator('h2').first()).toBeInViewport()
    await page.goBack()
  }
})

test('U02 · dar ekranda alınan ürünün tam tarihi, fiyatı ve karar süresi okunur', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await mockApp(page, 'dark')
  await page.goto('/odemeler/liste?v2=1')
  await expect(page.getByRole('button', { name: 'Alınanlar (1)' })).toHaveAttribute('aria-expanded', 'true')
  const date = page.getByText('26.10.2026', { exact: true })
  await expect(date).toBeVisible()
  await expect(page.getByText('aynı gün alındı')).toBeVisible()
  await expect(date.locator('..')).toContainText('100,00')
  await expect(page.getByRole('button', { name: 'Geri al', exact: true })).toBeVisible()
  for (const width of [320, 360, 375, 390, 414, 430]) {
    await page.setViewportSize({ width, height: 668 })
    expect(await date.locator('..').evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  }
})

test('U05, T03 · farklı yazımlarda sonuçlar ve sayfalama korunur', async ({ page }) => {
  const rows = Array.from({ length: 32 }, (_, i) => ({
    ...base, id: 'tx-' + i, type: 'payment', title: i ? 'Aydın Şarküteri' : 'Elektrik odendi',
    amount: 100, source_table: 'payments', occurred_at: now,
  }))
  await mockApp(page, 'light', { transaction_history: rows })
  await page.goto('/analiz/detay?v2=1')
  const field = page.getByLabel('Hareket ara')
  for (const query of ['odendi', 'ÖDENDİ', '  elektrik   ödendi ']) {
    await field.fill(query)
    await expect(page.locator('summary.v-row')).toHaveCount(1)
    await expect(page.locator('summary.v-row')).toContainText('Elektrik ödendi')
  }
  await field.fill('aydin sarkuteri')
  await expect(page.locator('summary.v-row')).toHaveCount(25)
  await page.getByRole('button', { name: 'Daha fazla göster (6)' }).click()
  await expect(page.locator('summary.v-row')).toHaveCount(31)
})

for (const theme of ['light', 'dark']) {
  test('U03, U04 · V2 metin kontrastı ve bildirim bölgesi · ' + theme, async ({ page }) => {
    test.setTimeout(90000)
    await mockApp(page, theme)
    await page.setViewportSize({ width: 390, height: 844 })
    for (const [path, ready] of [
      ['/varliklar/maas', 'Örnek maaş'], ['/kartlar', 'Örnek hesap'],
      ['/veri-sagligi', 'Türetilmiş alan tutarlılığı'], ['/analiz', 'Beklenen gelir'],
    ]) {
      await page.goto(path + '?v2=1')
      await expect(page.locator('main').getByText(ready, { exact: true }).first()).toBeVisible()
      await page.addScriptTag({ content: axe.source })
      const problems = await page.evaluate(async () => {
        await document.fonts.ready
        const engine = (window as Window & { axe?: typeof axe }).axe!
        const result = await engine.run(document, { runOnly: ['color-contrast', 'aria-prohibited-attr'] })
        return result.violations.map(rule => [rule.id, rule.nodes.map(node => node.target)])
      })
      expect(problems, path).toEqual([])
    }
  })
}
