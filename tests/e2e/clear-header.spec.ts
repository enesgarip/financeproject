import { expect, test } from '@playwright/test'
import { mockApp } from './audit-fixtures'

for (const theme of ['light','dark']) {
  test(`Kart detayında üst çubuk kaydırırken opak ve güvenli alanın altında kalır · ${theme}`, async ({page})=>{
    await page.setViewportSize({width:390,height:740})
    await mockApp(page,theme)
    await page.goto('/kartlar?v2=1&section=kartlar&card=credit-1')
    await expect(page.getByRole('button',{name:'Borç ödemesi kaydet',exact:true})).toBeVisible()
    const header = page.locator('.v-top')
    await header.evaluate(el => el.style.setProperty('--top-inset','59px'))
    await page.evaluate(()=>window.scrollTo({top:180,behavior:'instant'}))
    await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(0)
    const metrics = await header.evaluate(el=>{
      const css = getComputedStyle(el)
      return {
        top:el.getBoundingClientRect().top,
        title:el.querySelector('.v-title')!.getBoundingClientRect().top,
        color:css.backgroundColor,
        page:getComputedStyle(el.closest('.v2')!).backgroundColor,
        filter:css.getPropertyValue('backdrop-filter') || css.getPropertyValue('-webkit-backdrop-filter') || 'none',
      }
    })
    expect(metrics.top).toBeCloseTo(0,0)
    expect(metrics.title).toBeGreaterThan(59)
    expect(metrics.filter).toBe('none')
    expect(metrics.color).toBe(metrics.page)
    expect(metrics.color).not.toContain('rgba')
  })
}
