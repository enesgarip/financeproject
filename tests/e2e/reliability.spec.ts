import { expect, test } from '@playwright/test'
import { mockApp, base, userId } from './audit-fixtures'

test('çevrimdışı kart harcaması tek kimlikle bağlantıyı bekler', async ({page}) => {
  await mockApp(page,'light')
  const writes: string[] = []
  await page.route('**/rest/v1/rpc/add_card_expense', route => {
    writes.push(route.request().postDataJSON().p_source_event_id)
    return route.fulfill({json:{id:'queued'}})
  })
  await page.goto('/?v2=1')
  await page.clock.resume()
  await page.getByRole('button',{name:'İşlem ekle',exact:true}).click()
  await page.getByRole('link',{name:/^Harcama ekle/}).click()
  const form = page.locator('#hizli-harcama form')
  await form.getByRole('combobox',{name:'Hesap / kredi kartı',exact:true}).selectOption('credit-1')
  await form.getByLabel('Tutar (TL)',{exact:true}).fill('250')
  await form.getByLabel('Açıklama',{exact:true}).fill('Market')
  await page.context().setOffline(true)
  await form.getByRole('button',{name:'Kontrol et',exact:true}).click()
  await page.getByRole('alertdialog').getByText('Bağlanınca gönder').click()
  await expect(page.getByText('1 harcama bekliyor.',{exact:false})).toBeVisible()
  expect(writes).toEqual([])
  const key = 'finance:outbox:v1:' + userId
  const id = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!)[0].sourceEventId,key)
  await page.context().setOffline(false)
  await expect.poll(() => page.evaluate(k => sessionStorage.getItem(k),key)).toBeNull()
  expect(writes).toEqual([id])
})

test('ekstre dökümü ve otomasyon geçmişi istek üzerine açılır', async ({page}) => {
  await mockApp(page,'light',{
    card_expenses:[{...base,id:'e',card_id:'credit-1',spent_at:'2026-10-15',status:'posted',source:'sms',
      amount:100,installment_count:1,category:'Market',description:'Örnek işlem',statement_archive_id:'s'}],
    card_statement_archives:[{...base,id:'s',card_id:'credit-1',statement_date:'2026-10-20',statement_debt_amount:100,status:'paid',reconciled_bank_amount:101}]
  })
  await page.goto('/kartlar?v2=1&tracking=1')
  await page.clock.resume()
  await page.getByText('Ekstre farkları ve satırlar').click()
  await page.locator('summary').filter({hasText:'Örnek kart'}).first().click()
  await expect(page.getByText(/Banka ile ekstre borcu farkı 1,00/)).toBeVisible()
  await page.getByText('Otomasyon geçmişi',{exact:true}).click()
  await expect(page.getByText(/SMS · Kaydedildi/)).toBeVisible()
})
