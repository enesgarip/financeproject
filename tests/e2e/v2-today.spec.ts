import { test, expect } from '@playwright/test'
import { mockApp, base, tables } from './audit-fixtures'

test('V2 · kişisel özet, eşit dönemler ve finansal gizlilik', async ({page},info)=>{
  test.setTimeout(90000)
  await page.setViewportSize({width:390,height:1210})
  await mockApp(page,'light',{
    payments:[{...tables.payments[0],amount:35000}],
    card_expenses:['2026-09-03','2026-09-29','2026-10-04'].map((spent_at,i)=>({...base,id:'e'+i,card_id:'bank-1',status:'posted',amount:[250,900,400][i],spent_at,category:'Market',description:'Market',installment_count:1})),
    net_worth_snapshots:['2026-09-02','2026-09-20','2026-10-02','2026-10-24'].map((snapshot_date,i)=>({...base,id:'s'+i,snapshot_date,net_worth:[18000,20800,17200,22500][i]})),
  })
  await page.goto('/?v2=1')
  await expect(page.getByText(/için nakit açığı riski/)).toBeVisible()
  await page.getByText('Bugünü düzenle').click()
  await page.getByLabel('1. favori').selectOption('compare')
  await page.getByRole('checkbox',{name:'Genel durum'}).uncheck()
  await page.screenshot({path:info.outputPath('favorites.png'),animations:'disabled'})
  await page.reload()
  await page.getByRole('link',{name:'Karşılaştır',exact:true}).click()
  const report = page.locator('.v-compare')
  await expect(report).toContainText('150,00')
  await expect(report).toContainText('4.500,00')
  await expect(report).not.toContainText('1.150,00')
  await page.screenshot({path:info.outputPath('comparison.png'),animations:'disabled',fullPage:true})
  await report.getByText('Son iki tam ay').click()
  await expect(report).toContainText('1.150,00')
  await expect(report).toContainText('Kayıt yok')
  await page.getByRole('button',{name:'Tutarları gizle'}).click()
  await expect(report.locator('svg,.v-meter,.v-advice')).toHaveCount(0)
  await expect(report).not.toContainText('₺')
  await page.goBack()
  await expect(page.getByText('Bugünü düzenle')).toBeVisible()
  await expect(page.getByRole('heading',{name:'Genel durum'})).toHaveCount(0)
  await page.getByText('Bugünü düzenle').click()
  await page.getByText('Varsayılana dön').click()
  await expect(page.getByRole('heading',{name:'Genel durum'})).toBeVisible()
})
