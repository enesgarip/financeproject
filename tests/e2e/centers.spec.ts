import { expect, test } from '@playwright/test'
import { mockApp, base } from './audit-fixtures'

test('Finansal inceleme ve özel geliştirme taslağı ayrı tutulur',async ({page})=>{
  await page.setViewportSize({width:320,height:800})
  await mockApp(page,'light',{card_expenses:['a','b'].map(id=>({...base,id,card_id:'credit-1',spent_at:'2026-10-24',category:'Diğer',source:'sms',description:'Özel kayıt '+id,amount:17,installment_count:1,status:'posted'}))})
  await page.route('**/rest/v1/client_errors*',route=>{
    if (route.request().method() !== 'GET') return route.fallback()
    expect(new URL(route.request().url()).searchParams.get('select')).toBe('fingerprint,source')
    return route.fulfill({json:[{source:'error',fingerprint:'same'},{source:'error',fingerprint:'same'},{source:'network',fingerprint:'net'},{source:'network',fingerprint:'net'}]})
  })
  await page.route('**/rest/v1/rpc/fetch_usage_insights',r=>r.fulfill({json:{flows:[],comparison:{completed:19,failed:1},previous:{completed:16,failed:4},automation:{sms_errors:3}}}))
  const actions = 'https://api.github.com/repos/enesgarip/financeproject/actions/'
  await page.route(actions+'workflows/**', route=>route.fulfill({json:{workflow_runs:[
    {id:42,event:'schedule',created_at:'2026-12-22T06:41:13Z',status:'completed',conclusion:'success'},
  ]}}))
  await page.route(actions+'runs/42/jobs', route=>route.fulfill({json:{jobs:[{steps:[
    {name:'Layout-v1-020000000000',conclusion:'success'},
    {name:'Recheck original scenarios and verify candidate',conclusion:'success'},
  ]}]}}))
  await page.goto('/?v2=1&bolum=bildirim')
  await page.clock.resume()
  await page.getByRole('button',{name:'Hareketler',exact:true}).click()
  const review = page.getByRole('article').filter({hasText:'Özel kayıt a'})
  await expect(review).toBeVisible()
  await page.getByRole('button',{name:'Geliştirme',exact:true}).click()
  await expect(page.getByText('Tekrarlanan bağlantı hatalarını araştır')).toBeVisible()
  await expect(page.getByText('Tekrarlanan uygulama hatasını araştır')).toBeVisible()
  await expect(page.getByText(/önceki 7 günde %20, son 7 günde %5/)).toBeVisible()
  const scan = page.getByRole('region',{name:'Son ekran taraması'})
  await expect(scan).toContainText('Tamamlandı · Otomatik')
  await expect(scan).toContainText('09:41')
  await scan.getByText('12 görünümden 1 tanesinde taşma').click()
  await expect(scan.getByText('Hesaplarım · 320 px · kart borcu')).toBeVisible()
  await expect(scan.getByRole('link')).toHaveAttribute('href','https://github.com/enesgarip/financeproject/actions/runs/42')
  await page.getByText('Kategori seçimini hızlandır',{exact:true}).click()
  await page.getByRole('textbox',{name:'Neyi değiştirelim?'}).fill('Özel taslak')
  await page.getByRole('button',{name:'Finansal kontrol',exact:true}).click()
  await page.getByRole('button',{name:'Geliştirme',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Neyi değiştirelim?'})).toHaveValue('Özel taslak')
  await page.getByText('Geliştirme görevini önizle').click()
  const href = await page.getByRole('link',{name:/GitHub’da/}).getAttribute('href')
  expect(decodeURIComponent(href!)).not.toContain('Özel')
  await page.getByText('Codex ile değişiklik hazırla').click()
  const agent = new URL((await page.getByRole('link',{name:/ajan görevini incele/}).getAttribute('href'))!)
  expect(agent.searchParams.get('title')).toBe('[Denge Codex] Kategori seçimini hızlandır')
  expect(agent.searchParams.get('body')).not.toContain('Özel')
  expect(agent.origin).toBe('https://github.com')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByText('Taslağı kaydet').click()
  await page.reload()
  await page.getByRole('button',{name:'Geliştirme',exact:true}).click()
  await page.getByRole('button',{name:/Kategori seçimini hızlandır →/}).click()
  await expect(page.getByRole('textbox',{name:'Neyi değiştirelim?'})).toHaveValue('Özel taslak')
  await page.getByRole('button',{name:'Finansal kontrol',exact:true}).click()
  await page.getByRole('button',{name:'Hareketler',exact:true}).click()
  await review.getByText('1 gün ertele').click()
  await expect(review).toHaveCount(0)
  await expect(page.getByText('Bir gün ertelendi.')).toBeVisible()
})

test('Erişim hatası temiz tarama sayılmaz, yenileme önceki rapor biçimini okur', async ({page})=>{
  await mockApp(page,'light')
  let unavailable = true
  await page.route('https://api.github.com/**', route=>{
    if (unavailable) return route.fulfill({status:403,json:{}})
    const jobs = [{steps:[{name:'Recheck original scenarios and verify candidate',conclusion:'skipped'}]}]
    const run = {id:15,event:'workflow_dispatch',created_at:'2026-12-20T10:00:00Z',status:'completed',conclusion:'success'}
    return route.fulfill({json:route.request().url().endsWith('/jobs') ? {jobs} : {workflow_runs:[run]}})
  })
  await page.goto('/?v2=1&bolum=bildirim')
  await page.clock.resume()
  await page.getByRole('button',{name:'Geliştirme',exact:true}).click()
  const panel = page.getByRole('region',{name:'Son ekran taraması'})
  await expect(panel).toContainText('Tarama bilgisi alınamadı')
  await expect(panel).not.toContainText('taşma bulunmadı')
  unavailable = false
  await panel.getByRole('button',{name:'Yenile'}).click()
  await expect(panel).toContainText('12 görünümde taşma bulunmadı')
  await expect(panel).toContainText('Elle başlatıldı')
})
