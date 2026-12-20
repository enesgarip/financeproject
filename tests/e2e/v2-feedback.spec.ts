import { test, expect } from '@playwright/test'
import { mockApp, tables } from './audit-fixtures'

test('V2 · boş profilde her bölüm ilk kayda götürür', async ({page},info)=>{
  test.setTimeout(90000)
  await page.setViewportSize({width:360,height:760})
  await mockApp(page,'light',Object.fromEntries(Object.keys(tables).map(key=>[key,[]])))
  await page.goto('/?v2=1')
  const main = page.getByRole('main')
  await expect(main.getByText('İlk hesabını ekle')).toBeVisible()
  await expect(main.getByText('Ay sonu açığı')).toHaveCount(0)
  await page.screenshot({path:info.outputPath('welcome.png')})
  const nav = page.getByRole('navigation',{name:'Mobil gezinme'})
  for (const [section,action] of [['Hesaplarım','Hesap ekle'],['Hareketler','İlk hesabını ekle'],['Planım','Ödeme planla'],['Portföyüm','Varlık ekle']]) {
    await nav.getByText(section,{exact:true}).click()
    await expect(main.getByRole('link',{name:new RegExp(action)})).toHaveAttribute('href',/new=1/)
  }
  await main.getByRole('link',{name:'Varlık ekle'}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('V2 · eksik hareketleri yeniden denerken arama ve önceki kayıtlar korunur', async ({page},info)=>{
  await page.setViewportSize({width:390,height:820})
  await mockApp(page,'dark',{transaction_history:[{id:'tx',type:'payment',title:'Kitabevi',amount:70,occurred_at:'2026-10-26T07:00:00Z'}]})
  let fail = true
  let release!: ()=>void
  const wait = new Promise<void>(done=>{release=done})
  await page.route('**/rest/v1/card_ledger*',async route=>{
    if (fail) return route.fulfill({status:500,json:{message:'failure'}})
    await wait
    return route.fulfill({json:[]})
  })
  await page.goto('/analiz/detay?v2=1')
  const panel = page.locator('.v-time')
  await expect(panel.getByText('Kart hareketleri güncellenemedi.')).toBeVisible()
  await panel.getByLabel('Hareket ara').fill('kita')
  await expect(panel.getByText('Kitabevi')).toBeVisible()
  await page.screenshot({path:info.outputPath('retry.png')})
  fail = false
  await panel.getByText('Tekrar dene').click()
  try {
    await expect(panel.getByText('Hareketler yenileniyor…')).toBeVisible()
    await expect(panel.getByText('Kitabevi')).toBeVisible()
  } finally {release()}
  await expect(panel.getByText('Hareketler yenileniyor…')).toHaveCount(0)
  await expect(panel.getByRole('alert')).toHaveCount(0)
  await expect(panel.getByLabel('Hareket ara')).toHaveValue('kita')
})

test('V2 · ilk yanıt gelmeden boş profil veya tutar gösterilmez', async ({page})=>{
  await mockApp(page,'light')
  let release!: ()=>void
  const gate = new Promise<void>(resolve=>{release=resolve})
  await page.route('**/rest/v1/rpc/fetch_finance_snapshot*',async route=>{
    await gate
    return route.fallback()
  })
  await page.goto('/?v2=1')
  try {
    await expect(page.getByText('Finans bilgilerin yükleniyor…')).toBeVisible()
    await expect(page.locator('.v-hero')).toHaveCount(0)
    await expect(page.getByText('İlk hesabını ekle')).toHaveCount(0)
  } finally {release()}
  await expect(page.locator('.v-hero').first()).toBeVisible()
})

test('V2 · uzun hesap listeleri toplamı değiştirmeden açılır', async ({page})=>{
  await page.setViewportSize({width:320,height:720})
  await mockApp(page,'light',{cards:Array.from({length:6},(_,i)=>({...tables.cards[0],id:'bank-'+i,card_name:'Hesap '+i}))})
  await page.goto('/?v2=1&bolum=hesaplar')
  const total = page.locator('.v-hero').first()
  const before = await total.textContent()
  const last = page.getByRole('link',{name:/^Hesap 5 /})
  await expect(last).toBeHidden()
  await page.getByRole('button',{name:'3 hesap daha göster'}).click()
  await expect(last).toBeVisible()
  expect(await total.textContent()).toBe(before)
  await page.getByRole('button',{name:'Listeyi daralt'}).click()
  await expect(last).toBeHidden()
})
