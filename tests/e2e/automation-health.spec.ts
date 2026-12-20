import { expect, test } from '@playwright/test'
import { mockApp, now } from './audit-fixtures'

test('kontrol listesi yalnız durum okur ve SMS hatalarına ulaşır', async ({page}) => {
  await mockApp(page,'light',{sms_log:[{id:'1',created_at:now,status:'error',sms_type:'unrecognized',raw_sms:'test',error_message:'Biçim hatası'}]})
  const reads:string[]=[]
  page.on('request',request=>{
    const url=new URL(request.url())
    if(url.pathname.endsWith('/sms_log') && url.searchParams.get('limit') === '50') reads.push(url.searchParams.get('select') ?? '')
  })
  await page.goto('/?v2=1&bolum=bildirim')
  await page.clock.resume()
  await expect(page.getByText('Son 1 SMS kaydında 1 hata')).toBeVisible()
  expect(reads).toEqual(['created_at,status,sms_type'])
  await page.getByText('Son 1 SMS kaydında 1 hata').click()
  await page.getByRole('button',{name:'Sadece hatalar'}).click()
  await expect(page.getByText(/Mesaj biçimi tanınmadı/)).toBeVisible()
  await page.goto('/veri-sagligi/islemler?sms=1#otomasyon')
  await page.getByText('Tüm SMS geçmişini aç').click()
  await expect(page.getByRole('button',{name:'Sadece hatalar'})).toBeVisible()
})
