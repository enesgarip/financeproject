import { test, expect } from '@playwright/test'
import { tables, mockApp } from './audit-fixtures'

for (const width of [320,1280]) {
  test(`Aynı günün girişi ve çıkışı ayrı görünür · ${width}`, async ({page}) => {
    await page.setViewportSize({width,height:810})
    await mockApp(page,width === 320 ? 'dark' : 'light',{
      payments:[{...tables.payments[0],due_date:'2026-11-02',recurrence_day:2}],
    })
    await page.goto('/?v2=1&bolum=plan')
    await page.clock.resume()
    const day = page.getByRole('group',{name:'Vade günü'}).getByRole('button',{name:/giriş, çıkış/}).first()
    await expect(day).toContainText('+−')
    await day.click()
    const income = page.locator('.v-row').filter({hasText:'Örnek maaş'}).locator('strong')
    const expense = page.locator('.v-row').filter({hasText:'Örnek aidat'}).locator('strong')
    await expect(income).toContainText('Giriş+')
    await expect(expense).toContainText('Çıkış−')
    expect(await income.evaluate(el=>getComputedStyle(el).color)).not.toEqual(await expense.evaluate(el=>getComputedStyle(el).color))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}
