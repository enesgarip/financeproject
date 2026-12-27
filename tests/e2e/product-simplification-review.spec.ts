import { test, expect, type Locator } from '@playwright/test'
import { mockApp, base, tables, now } from './audit-fixtures'

test.use({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul' })
test('Ürün incelemesi · beş günlük iş, önce telefon sonra masaüstü', async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000)
  const expense = (id: string, amount: number, spent_at: string, status = 'posted') => ({
    ...base, id, card_id: 'credit-1', spent_at, amount, status, source: 'manual', description: 'Market ' + id,
    category: 'Market', installment_count: 1, installment_amount: amount, posted_at: now, statement_archive_id: null, current_settlement_id: null,
  })
  const history = Array.from({ length: 6 }, (_, i) => ({
    ...base, id: 'history-' + i, type: 'payment', title: i === 5 ? 'Eylül servis bedeli' : 'Ekim işlem ' + i,
    amount: i === 5 ? 275 : 45 + i, occurred_at: i === 5 ? '2026-09-12T12:00:00Z' : '2026-10-2' + i + 'T12:00:00Z',
  }))
  const dues = [{...tables.payments[0], status: 'bekliyor', recurrence: 'none', recurrence_day: null}]
  for (const [width, height] of [[390,844], [1440,900]]) {
  const context = await browser.newContext({baseURL, locale:'tr-TR',timezoneId:'Europe/Istanbul',viewport:{width,height}, isMobile:width===390,hasTouch:width===390,deviceScaleFactor:1})
  const page = await context.newPage()
  await mockApp(page, 'light', {
    cards: [tables.cards[0], tables.cards[1], {...tables.cards[2], statement_day: 20, due_day: 30, debt_amount: 3750,
      statement_debt_amount: 2500, current_period_spending: 1250, credit_limit: 20000}],
    transaction_history: history, payments: dues, card_expenses: [
      expense('A', 450, '2026-10-22'), expense('B', 800, '2026-10-24'),
      expense('C', 180, '2026-09-18'), expense('D', 320, '2026-10-25', 'provision'),
    ],
  })
  let writes = 0
  await page.route('**/rpc/submit_finance_payment*', route => {
    console.log('DEN_WRITE ' + JSON.stringify(route.request().postDataJSON()))
    writes++
    dues[0].status = 'ödendi'
    return route.fulfill({json: 0})
  })
  const main = page.locator('main')
  const flatten = (s: string) => s.replace(/\s+/g, ' ').trim()

    const nav = page.getByRole('navigation',{name:width === 390 ? 'Mobil gezinme' : 'Ana gezinme',exact:true})
    const log = (key: string, value: unknown) => console.log('DEN_DATA ' + JSON.stringify([width,key,value]))
    async function inspect(target: Locator) {
      await target.first().waitFor({timeout: 10000})
      return target.first().evaluate(el => {
        const b = el.getBoundingClientRect()
        return {text:(el as HTMLElement).innerText.replace(/\s+/g,' ').trim(), y:Math.round(b.top), height:Math.round(b.height), scroll:Math.round(scrollY), screen:innerHeight}
      })
    }
    async function press(target: Locator, name: string) {
      log('step '+name, await inspect(target))
      if (width === 390) await target.first().tap()
      else await target.first().click()
    }
    async function shot(id: string) {
      await page.evaluate(() => document.fonts.ready.then(() => true))
      const bytes = await page.screenshot({type:'jpeg',quality:62,animations:'disabled'})
      await info.attach(id+'-'+width+'.jpg',{body:bytes,contentType:'image/jpeg'})
      if (['today','market','account','payment'].includes(id)) {
        const b64 = bytes.toString('base64')
        for (let i=0;i<b64.length;i+=1500) console.log('DEN_IMG '+id+width+' '+i+' '+b64.slice(i,i+1500))
      }
    }
    async function home() {
      dues[0].status = 'bekliyor'
      await page.goto('/?v2=1')
      await page.locator('.v-today .v-hero').waitFor()
    }
    async function task(name: string, fn: () => Promise<void>) {
      try { await home(); await fn(); log(name, 'tamam') }
      catch(e) { log(name+' hata',String(e)); log('ekran', flatten(await page.locator('body').innerText()).slice(0,3400)) }
    }
    await task('günlük', async () => {
      log('ilk gösterge',await inspect(page.locator('.v-hero')))
      log('bugün',flatten(await main.innerText()))
      await shot('today')
    })
    await task('ödeme', async () => {
      const pay = main.getByRole('button').filter({hasText:'Örnek aidat'})
      log('ilk vade',await inspect(pay))
      await press(pay,'aidat')
      const form = page.getByRole('dialog')
      log('ödeme formu',flatten(await form.innerText()))
      await shot('payment')
      const select = form.getByRole('combobox').first()
      log('ilk hesap değeri',await select.inputValue())
      log('hesap seç',await inspect(select))
      await select.selectOption('bank-1')
      await press(form.getByRole('button',{name:'Kontrol et'}),'kontrol')
      const review = page.getByRole('alertdialog')
      log('onay',flatten(await review.innerText()))
      const before = writes
      await press(review.getByRole('button').filter({hasNotText:/Düzenle|Vazgeç|İptal|Kapat/}).last(),'onayla')
      await expect.poll(()=>writes).toBe(before+1)
      await expect(form).toBeHidden()
      await expect(page.getByText('Ödeme kaydedildi.',{exact:true})).toBeVisible()
      log('ödeme sonucu',flatten(await page.locator('body').innerText()).slice(-1700))
    })
    await task('market', async () => {
      await press(main.getByText('Raporlar ve geçmiş',{exact:true}),'raporlar')
      await press(main.getByRole('link',{name:/Aylık harcamalar ve faturalar/}),'aylık')
      const section = page.getByRole('region',{name:'Aylık harcama özeti',exact:true})
      log('aylık sayfa',flatten(await main.innerText()).slice(0,2600))
      const market = section.locator('summary').filter({hasText:'Market'}).first()
      log('market cevabı',await inspect(market))
      await market.scrollIntoViewIfNeeded()
      log('aylık içerik',flatten(await section.innerText()))
      await shot('market')
    })
    await task('kart', async () => {
      log('Bugün ekstre',await inspect(main.getByRole('button').filter({hasText:'Örnek kart ekstre borcu'})))
      await press(nav.getByRole('link',{name:'Hesaplarım'}),'hesaplar')
      const wallet = main.locator('.v-plastic')
      await press(wallet.locator('summary'),'kartı aç')
      log('kart içeriği',flatten(await wallet.innerText()))
      await wallet.scrollIntoViewIfNeeded()
      await shot('account')
      await press(nav.getByRole('link',{name:'Planım'}),'plan')
      const row = main.getByRole('button').filter({hasText:'Örnek kart ekstre borcu'})
      log('plan vade',await inspect(row))
      log('plan',flatten(await main.innerText()))
    })
    await task('geçmiş', async () => {
      await press(nav.getByRole('link',{name:'Hareketler'}),'hareketler')
      const field = main.getByRole('searchbox',{name:'Hareket ara'})
      await press(field,'arama alanı')
      await field.fill('servis')
      const row = main.locator('summary').filter({hasText:'Eylül servis bedeli'})
      await press(row,'bulunan işlem')
      log('işlem ayrıntısı',await inspect(main.locator('details[open]').filter({hasText:'Eylül servis bedeli'}).last()))
      await shot('history')
    })
    await task('bildirim', async () => {
      await press(page.getByRole('link',{name:'Bildirim merkezi'}),'bildirim')
      await main.getByText('Kontrol listesi',{exact:true}).waitFor()
      log('bildirim',flatten(await main.innerText()))
    })
    await context.close()
  }
})
