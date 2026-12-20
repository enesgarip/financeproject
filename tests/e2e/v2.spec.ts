import { expect, test } from '@playwright/test'
import { base, mockApp, tables } from './audit-fixtures'

const demo = {
  cards: tables.cards.map((row,index) => ({ ...row, card_name: ['Vadesiz TL','Birikim hesabı','Maximum'][index] })),
  payments: [{ ...tables.payments[0], title:'Site aidatı' }],
  salary_history: [{ ...tables.salary_history[0], title:'Maaş' }],
  assets: [
    { ...tables.assets[0], category:'Fon', name:'Para piyasası fonu', estimated_value_try: 34000 },
    { ...tables.assets[0], id: 'stock', category:'Hisse', name:'Enerji', estimated_value_try: 21800 },
    { ...tables.assets[0], id: 'cash', category:'Nakit', name:'Cüzdan', estimated_value_try: 1500 },
  ],
  transaction_history: ['İnternet faturası','Market alışverişi','Kitabevi','Ulaşım kartı'].map((title,i) => ({
    ...base, id:'tx-'+i, type:'payment', title, amount:[459,1245.75,326,300][i], source_table:'payments',
    occurred_at: '2026-10-'+(26-i)+'T10:00:00Z',
  })),
}

for (const width of [390, 1366, 320]) {
  test(`Denge V2 · beş bölüm ve gizlilik · ${width}`, async ({ page }, testInfo) => {
    test.setTimeout(90000)
    await page.setViewportSize({width, height: 900})
    await mockApp(page, width === 320 ? 'dark' : 'light', demo)
    await page.goto('/?v2=1')
    const nav = page.getByRole('navigation', { name: width < 931 ? 'Mobil gezinme' : 'Ana gezinme' })
    for (const [name, ready] of [['Bugün','Ay sonuna kalan'],['Hesaplarım','Toplam nakit'],['Hareketler','Son hareketler'],['Planım','Kalan ödemeler'],['Portföyüm','Toplam varlık']]) {
      await nav.getByText(name, { exact:true }).click()
      await expect(page.getByRole('heading',{name, exact:true}).first()).toBeVisible()
      await expect(page.getByText(ready,{exact:true}).first()).toBeVisible()
      if (name === 'Hareketler') await expect(page.getByText('Kitabevi').first()).toBeVisible()
      await page.evaluate(async () => { await document.fonts.ready })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({ animations:'disabled', path:testInfo.outputPath(name+'.png') })
    }
    await page.getByRole('button',{name:'Tutarları gizle'}).click()
    await expect(page.locator('.v-hero')).toContainText('••••')
    await expect(page.locator('.v-meter')).toHaveCount(0)
    await page.getByRole('link',{name:'Bildirim merkezi'}).click()
    await expect(page.getByText('Kontrol listesi',{exact:true})).toBeVisible()
    await page.getByText('Provizyonları incele').first().click()
    await expect(page).toHaveURL(/panel=provizyon/)
  })
}

test('V2 · hareket araması, vade seçimi ve kaydetmeden geri dönüş', async ({ page }, testInfo) => {
  await page.setViewportSize({width:390,height:844})
  await mockApp(page,'dark',demo)
  await page.goto('/analiz/detay?v2=1')
  await page.getByLabel('Hareket ara').fill('kitabevi')
  await expect(page.getByText('Kitabevi')).toBeVisible()
  await expect(page.getByText('Market alışverişi')).toHaveCount(0)
  await page.getByText('Kitabevi').click()
  await page.goto('/?bolum=plan')
  const dates = page.getByRole('group',{name:'Vade günü'})
  await dates.getByRole('button',{name:/28 Eki/}).click()
  await expect(page.getByText('Site aidatı')).toBeVisible()
  await expect(page.getByText('Maaş',{exact:true})).toHaveCount(0)
  await page.getByRole('navigation',{name:'Mobil gezinme'}).getByText('Bugün').click()
  await expect(page.locator('.v-today')).toBeVisible()
  await page.clock.resume()
  await page.getByRole('button',{name:'İşlem ekle',exact:true}).click()
  await page.getByRole('link',{name:/^Harcama ekle/}).click()
  const form = page.locator('#hizli-harcama form')
  await form.getByRole('combobox',{name:'Hesap / kredi kartı',exact:true}).selectOption('credit-1')
  await form.getByLabel('Tutar (TL)',{exact:true}).fill('250')
  await form.getByLabel('Açıklama',{exact:true}).fill('Market')
  await form.getByRole('button',{name:'Kontrol et',exact:true}).click()
  const review = page.getByRole('alertdialog')
  await expect(review).toContainText('Market')
  await page.screenshot({path:testInfo.outputPath('confirmation.png')})
  await review.getByText('Düzenle').click()
  await expect(form.getByLabel('Açıklama',{exact:true})).toHaveValue('Market')
  await page.getByRole('button',{name:'Menü ve tercihler'}).click()
  const discard = page.waitForEvent('dialog')
  const leaving = page.getByText('Klasik görünüme dön').click()
  const prompt = await discard
  expect(prompt.message()).toContain('Kaydedilmemiş')
  await prompt.accept()
  await leaving
  await expect(page.getByRole('heading',{name:'Finans özeti',exact:true})).toBeVisible()
})

test('V2 · ana gösterge, kart ayrıntısı, nakit tahmini ve dağılım gizliliği', async ({page})=>{
  test.setTimeout(90000)
  await page.setViewportSize({width:390,height:844})
  await mockApp(page,'light',demo)
  await page.goto('/?v2=1')
  await page.getByRole('group',{name:'Ana gösterge'}).getByText('Nakit').click()
  await page.reload()
  await expect(page.locator('.v-hero')).toContainText('Bugünkü nakit')
  await page.goto('/?bolum=hesaplar')
  await page.locator('.v-plastic summary').click()
  await expect(page.locator('.v-plastic')).toContainText('9.000')
  await expect(page.locator('.v-plastic a').last()).toHaveAttribute('href',/card=credit-1&panel=taksitler/)
  await page.goto('/?bolum=plan')
  await page.getByRole('button',{name:/^28 Eki/}).click()
  await expect(page.locator('.v-day-total')).toContainText('Tahmini gün sonu nakdi')
  await page.getByRole('button',{name:/^29 Eki/}).click()
  await expect(page.locator('.v-day-total')).toContainText('Kayıtlı hareket yok')
  await page.goto('/?bolum=portfoy')
  await page.locator('.v-mix').getByText('Hisse').click()
  await expect(page.locator('.v-day-total')).toContainText('21.800')
  await page.getByRole('button',{name:'Tutarları gizle'}).click()
  await expect(page.locator('.v-mix')).toHaveCount(0)
})

test('V2 · son işlemden ayrıntıya, defterden hesaba ve geri', async ({page})=>{
  test.setTimeout(90000)
  await page.setViewportSize({width:390,height:760})
  const account_ledger = Array.from({length:31},(_,i)=>({
    ...base, id:'entry-'+i, kind:'withdrawal', card_id:'bank-1',
    amount_kurus:i===0 ? -45900 : -(i+1)*100,
    occurred_at:new Date(Date.parse('2026-10-26T10:00:00Z')-i*600000).toISOString(),
    note:i===0 ? 'Banka (otomatik kayıt)' : 'Kafe '+i,
  }))
  await mockApp(page,'light',{...demo, account_ledger})
  await page.goto('/?v2=1')
  await page.getByRole('link',{name:/Kitabevi/}).click()
  const panel = page.locator('.v-time')
  await expect(panel.locator('details[open] summary.v-row')).toContainText('Kitabevi')
  const scopes = panel.getByRole('group',{name:'Hareket görünümü'})
  await scopes.getByText('Tümü').click()
  await panel.getByLabel('Hareket ara').fill('otomatik kayıt')
  await expect(panel.getByText('0 sonuç')).toBeVisible()
  await scopes.getByText('Hesap',{exact:true}).click()
  await expect(panel.getByText('1 sonuç')).toBeVisible()
  await panel.getByLabel('Hareket ara').fill('Kafe')
  await panel.getByText('Filtreler',{exact:true}).click()
  await panel.getByLabel('Hesap veya kart').selectOption('bank-1')
  await panel.getByLabel('Hareket yönü').selectOption('outflow')
  await panel.getByRole('button',{name:/Daha fazla/}).click()
  await panel.locator('summary.v-row').last().click()
  const source = panel.getByRole('link',{name:/Kaynağa git/})
  await source.scrollIntoViewIfNeeded()
  const position = await page.evaluate(()=>scrollY)
  expect(position).toBeGreaterThan(500)
  await source.click()
  await expect(page).toHaveURL(/card=bank-1/)
  await page.getByRole('button',{name:'Hareket listesine dön'}).click()
  await expect(panel.getByLabel('Hareket ara')).toHaveValue('Kafe')
  await expect(panel.getByLabel('Hareket yönü')).toHaveValue('outflow')
  await expect(panel.locator('summary.v-row')).toHaveCount(30)
  await expect(source).toBeInViewport()
  expect(page.url()).not.toContain('Kafe')
  await panel.locator('.v-refine summary').click()
  await panel.getByRole('button',{name:'Çıkış filtresini kaldır'}).click()
  await expect(panel.getByRole('button',{name:'Vadesiz TL filtresini kaldır'})).toBeVisible()
  await expect(panel.getByRole('button',{name:'Çıkış filtresini kaldır'})).toHaveCount(0)
  await panel.getByRole('button',{name:'Temizle',exact:true}).click()
  await expect(panel.getByLabel('Hareket ara')).toHaveValue('')
  await panel.getByRole('button',{name:'Geri al',exact:true}).click()
  await expect(panel.getByLabel('Hareket ara')).toHaveValue('Kafe')
  await expect(panel.getByRole('button',{name:'Vadesiz TL filtresini kaldır'})).toBeVisible()
  await expect(scopes.getByText('Hesap',{exact:true})).toHaveAttribute('aria-pressed','true')
})
