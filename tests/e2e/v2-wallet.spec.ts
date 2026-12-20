import { expect, test } from '@playwright/test'
import { mockApp, tables } from './audit-fixtures'

test('Hesaplarım · uzun kart adı borcu sağ kenardan kaydırmaz', async ({page})=>{
  test.setTimeout(90000)
  const cards = ['Gold','Hepsiburada Worldcard','UzunKartAdıAralıksızYazıldığında'].map((card_name,i)=>({
    ...tables.cards[2], id:'credit-'+i, bank_name:['Denizbank','Yapı Kredi','QNB'][i], card_name,
    debt_amount:[1250,123456.78,0][i], credit_limit:250000,
  }))
  await mockApp(page,'light',{cards:[tables.cards[0],...cards]})
  await page.setViewportSize({width:393,height:852})
  await page.goto('/?v2=1&bolum=hesaplar')
  const summaries = page.locator('.v-plastic summary')
  await expect(summaries).toHaveCount(3)
  await page.evaluate(()=>document.fonts.ready)
  for (const width of [393,320,375,430,1366]) {
    await page.setViewportSize({width,height:852})
    const gaps = await summaries.evaluateAll(rows=>rows.map(row=>{
      const amount = row.querySelector('strong span')!
      return Math.round(row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight) - amount.getBoundingClientRect().right)
    }))
    expect(gaps,String(width)).toEqual([0,0,0])
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
  await summaries.nth(1).click()
  await expect(page.locator('.v-plastic[open] nav')).toBeVisible()
  await page.getByRole('button',{name:'Tutarları gizle'}).click()
  await expect(summaries.nth(1)).not.toContainText('123.456')
})
