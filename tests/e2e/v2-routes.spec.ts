import { expect, test } from '@playwright/test'
import { mockApp } from './audit-fixtures'

test('V2 · tüm uygulama sayfaları mobilde yüklenir ve yatay taşma yapmaz', async ({ page }, testInfo) => {
  test.setTimeout(150000)
  await page.addInitScript(() => sessionStorage.setItem('denge.interface','1'))
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApp(page, 'light')
  await page.route('**/rest/v1/rpc/fetch_usage_insights', route => route.fulfill({ json: {
    rows: [], comparison: { active_days: 0, page_views: 0, completed: 0, failed: 0 },
    previous: { active_days: 0, page_views: 0, completed: 0, failed: 0 }, flows: [], sources: [],
    automation: { card_sms: 0, account_sms: 0, sms_errors: 0, foreign_completed: 0, foreign_pending: 0, foreign_pending_over_day: 0 },
  } }))
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const routes = [
    ['/', 'Bugün', 'Ay sonuna kalan'], ['/kartlar', 'Hesaplar ve kartlar', 'Örnek hesap'], ['/varliklar', 'Varlıklar', 'Toplam varlık'],
    ['/varliklar/maas', 'Maaş', 'Örnek maaş'], ['/varliklar/altin', 'Altın', 'Henüz altın işlemi yok'], ['/varliklar/borsa', 'Hisseler', 'İşlem geçmişi'], ['/varliklar/araclar', 'Araçlar', 'TEST'],
    ['/borclar/krediler', 'Krediler', 'Henüz kredi yok'], ['/borclar/kisiler', 'Kişiler', 'Henüz kişi kaydı yok'], ['/odemeler', 'Ödemeler', 'Kalan ödemeler'],
    ['/odemeler/hedefler', 'Bütçe ve hedefler', 'Ay bütçesi'], ['/odemeler/alsam-mi', 'Alsam mı?', 'Bunu alsam ne olur?'], ['/odemeler/liste', 'Alınacaklar', 'Bekleyen ürün'], ['/odemeler/baglamlar', 'Gider grupları', 'Henüz gider yok.'],
    ['/analiz', 'Analiz', 'Beklenen gelir'], ['/analiz/detay', 'Hareketler', 'Son hareketler'], ['/analiz/asistan', 'Asistan', 'Bu ayı değerlendir'],
    ['/veri-sagligi', 'Veri kontrolü', 'Türetilmiş alan tutarlılığı'], ['/veri-sagligi/islemler', 'Bakım', 'JSON yedek'], ['/veri-sagligi/kullanim', 'Kullanım istatistikleri', 'Dönem karşılaştırması'],
  ]
  for (const [path, title, readyText] of routes) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: title, exact: true }).first()).toBeVisible()
    await expect(page.locator('main').getByText(readyText, { exact: true }).first()).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Bir şeyler ters gitti')
    await page.evaluate(async () => { await document.fonts.ready })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`${path === '/' ? 'ozet' : path.slice(1).replaceAll('/', '-')}.png`), animations: 'disabled', fullPage: true })
  }
  expect(errors).toEqual([])
})
