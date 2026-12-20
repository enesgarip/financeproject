import { expect, test } from '@playwright/test'
import { mockApp } from './audit-fixtures'

test('Ekstrede kart, taksit ve tekrar kontrolü kayıttan önce çalışır', async ({page}) => {
  await page.setViewportSize({width:320,height:740})
  await mockApp(page, 'light', {card_aliases:[{card_id:'credit-1', last_four_digits:'1234'}]})
  await page.route('**/src/lib/pdfText.ts', route => route.fulfill({
    contentType:'application/javascript', body:'export async function extractPdfText(file){return file.text()}',
  }))
  await page.goto('/kartlar?section=kartlar&card=credit-1')
  await page.clock.resume()
  await page.getByRole('button',{name:'Örnek kart işlemleri', exact:true}).click()
  await page.getByRole('menu').getByRole('button',{name:'Ekstre içe aktar', exact:true}).click()
  const dialog = page.getByRole('dialog',{name:'Ekstre İçe Aktar'})
  const upload = (digits:string) => dialog.locator('input[type=file]').setInputFiles({
    name:'test.pdf',mimeType:'application/pdf', buffer:Buffer.from(`
Kart Numarası 5555 74** **** ${digits}
Hesap Kesim Tarihi 04/06/2026
Son Ödeme Tarihi 15/06/2026
Dönem Borcu 4,000.00 TL
Önceki Hesap Bakiyeniz 0.00 TL
Toplam Faiz ve Ücretler 0.00 TL
Dönem İçi Harcamanız 4,000.00 TL
Ödemeler 0.00 TL
İşlem Tarihi Dönemiçi İşlemler Kalan Borç / Taksit Bonus(TL) İşlem Tutarı
19/03/2026 TEST MARKET Peş. Taksit 3.Tk Anapara 6,000.00/6-3 2,000.00 TL
19/03/2026 TEST MARKET Peş. Taksit 3.Tk Anapara 6,000.00/6-3 2,000.00 TL`),
  })
  await upload('5432')
  await expect(dialog.getByText(/seçilen kartla uyuşmuyor/)).toBeVisible()
  await upload('1234')
  const save = dialog.getByRole('button',{name:/satırla yeniden kur/})
  await expect(save).toBeDisabled()
  await dialog.getByRole('button',{name:/Kontrol gereken 2/}).click()
  await expect(dialog.getByTestId('statement-import-row')).toHaveCount(2)
  await expect(dialog.getByText(/Bankada gelecek borç/).first()).toContainText('6.000')
  await dialog.getByRole('checkbox').check()
  await expect(save).toBeEnabled()
  await dialog.getByText("Kategori düzenle").first().click()
  await dialog.getByRole("combobox").first().selectOption("Ulaşım")
  await expect(save).toBeDisabled()
  await dialog.getByText(/Taslak değişiklikleri/).click()
  await dialog.getByRole("button", {name:"Son değişikliği geri al"}).click()
  await expect(dialog.getByText(/Taslak değişiklikleri/)).toHaveCount(0)
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
})

test('Ekstre geçmişinde yalnız onaylanan sürüm sunucuya gönderilir', async ({page}) => {
  await page.setViewportSize({width:320,height:740})
  await mockApp(page,'light')
  const requests: unknown[] = []
  await page.route('**/rpc/list_statement_versions', route => route.fulfill({json:[
    {version_id:'22',created_at:'2026-06-06T09:00:00Z',statement_date:'2026-06-04',bank_amount:200,row_count:2,restore_amount:100,restored:false},
  ]}))
  await page.route('**/rpc/restore_statement_version', route => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({json:{bankAmount:100}})
  })
  await page.goto('/kartlar?section=kartlar&card=credit-1')
  await page.clock.resume()
  await page.getByRole('button',{name:'Örnek kart işlemleri', exact:true}).click()
  await page.getByRole('menu').getByRole('button',{name:'Ekstre içe aktar', exact:true}).click()
  const dialog = page.getByRole('dialog',{name:'Ekstre İçe Aktar'})
  await dialog.getByText('İçe aktarma geçmişi').click()
  await dialog.getByText('Son yüklemeyi geri al').click()
  await dialog.getByText('Vazgeç').click()
  expect(requests).toHaveLength(0)
  await dialog.getByText('Son yüklemeyi geri al').click()
  await dialog.getByText('Önceki sürümü uygula').click()
  await expect(dialog).toBeHidden()
  expect(requests).toEqual([{p_card_id:'credit-1',p_version_id:'22'}])
})
