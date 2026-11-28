import { expect, test } from '@playwright/test'

test.use({ serviceWorkers: 'block' })
test.skip(process.env.E2E_LOCAL_AUTH_SMOKE !== '1', 'yerel Supabase ve demo seed gerekir')

test('demo kullanıcı giriş yapınca gerçek finans snapshotı ve Özet açılır', async ({ page, baseURL }) => {
  const app = new URL('/', baseURL)
  const backend = new URL(process.env.VITE_SUPABASE_URL ?? '')
  for (const url of [app, backend]) {
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
      throw new Error('Demo girişi yalnızca 127.0.0.1 üzerindeki uygulama ve Supabase ile çalışır.')
    }
  }

  await page.route('**/*', route => {
    const { origin } = new URL(route.request().url())
    return origin === app.origin || origin === backend.origin ? route.continue() : route.abort()
  })
  await page.goto('/login')
  await page.getByLabel('E-posta adresi', { exact: true }).fill('t@t.com')
  await page.getByLabel('Şifre', { exact: true }).fill('password123')

  const snapshotURL = new URL('/rest/v1/rpc/fetch_finance_snapshot', backend)
  const [snapshot] = await Promise.all([
    page.waitForResponse(response => response.url() === snapshotURL.href && response.ok()),
    page.getByRole('button', { name: 'Giriş yap', exact: true }).click(),
  ])
  const data = await snapshot.json()
  expect(data.cards).toEqual(expect.arrayContaining([expect.objectContaining({ card_name: 'Vadesiz TL' })]))
  await expect(page).toHaveURL(app.href)
  await expect(page.getByText('Ay sonuna kalan', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Hesaplamak için veri yok')).toHaveCount(0)

  // Yeni takip gerçek UI → RPC → PostgreSQL → yenileme sınırını da geçmeli.
  const summary = page.getByRole('region', { name: 'Son baktığından beri' })
  await expect(summary.getByRole('button', { name: /^(Değişiklik takibini başlat|Bu okumayı gördüm)$/ })).toBeVisible()
  const start = summary.getByRole('button', { name: 'Değişiklik takibini başlat' })
  if (await start.isVisible()) {
    const [acknowledgement] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/rpc/acknowledge_activity')),
      start.click(),
    ])
    expect(acknowledgement.ok()).toBe(true)
  }
  await expect(summary.getByRole('button', { name: 'Bu okumayı gördüm' })).toBeVisible()
  await page.goto('/kartlar?tracking=1#islem-takibi')
  const tracking = page.getByRole('region', { name: 'İşlem takibi', exact: true })
  await expect(tracking.getByRole('heading', { name: 'İşlem takibi', exact: true })).toBeVisible()
  const review = tracking.getByRole('button', { name: 'İncelendi', exact: true }).first()
  if (await review.isVisible()) {
    const [saved] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/rpc/set_activity_review')),
      review.click(),
    ])
    expect(saved.ok()).toBe(true)
    const submitted = saved.request().postDataJSON()
    await expect(tracking.getByText('İnceleme kaydedildi.', { exact: true })).toBeVisible()
    const persisted = page.waitForResponse(response => response.url().endsWith('/rpc/fetch_activity_tracking') && response.ok()).then(response => response.json())
    await page.reload()
    expect((await persisted).reviews).toEqual(expect.arrayContaining([expect.objectContaining({ item_key: submitted.p_key, fingerprint: submitted.p_fingerprint, status: 'reviewed' })]))
  }
})
