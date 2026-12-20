import { expect, test } from '@playwright/test'
import { bank, base, mockApp, now } from './audit-fixtures'

const expense = { ...base, id: 'expense-tracking', card_id: 'credit-1', spent_at: '2026-10-25', amount: 100, description: 'Test alışverişi', category: 'Market', installment_count: 1, installment_amount: 100, status: 'posted', source: 'sms', statement_archive_id: null, posted_at: now }

test('320px işlem hikâyesi, iade eşleştirme ve haftalık ilerleme yalnız takip RPC’lerini yazar', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await mockApp(page, 'light', { card_expenses: [expense] })
  const context = {
    read_at: now, ledger_since: '2026-07-28T00:00:00Z',
    checkpoint: { ...base, seen_at: '2026-10-25T09:00:00Z', balances: { 'bank-1': 20000 } },
    balances: { 'bank-1': 20100 }, reviews: [] as Record<string, unknown>[], refunds: [] as Record<string, unknown>[],
    account_events: [{ ...base, id: 'deposit-1', card_id: bank.id, occurred_at: '2026-10-26T08:00:00Z', kind: 'deposit', amount_kurus: 10000, note: 'Test para girişi' }],
    card_credits: [], recent_expenses: [expense], recent_history: [], sms_errors: [],
  }
  const writes: { name: string; args: Record<string, unknown> }[] = []
  await page.route('**/rest/v1/rpc/*', async route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    if (name === 'fetch_activity_tracking') return route.fulfill({ json: context })
    if (!['track_expense_refund', 'match_tracked_refund', 'set_activity_review', 'acknowledge_activity'].includes(name)) return route.fallback()
    const args = route.request().postDataJSON()
    writes.push({ name, args })
    if (name === 'track_expense_refund') context.refunds.push({ ...base, id: 'refund-1', expense_id: args.p_expense_id, expected_amount: args.p_amount, expected_by: args.p_expected_by, status: 'waiting', matched_id: null, matched_kind: null })
    if (name === 'match_tracked_refund') context.refunds[0] = { ...context.refunds[0], status: 'matched', matched_id: args.p_event_id, matched_kind: args.p_kind }
    if (name === 'set_activity_review') context.reviews = [...context.reviews.filter(row => row.item_key !== args.p_key), { ...base, item_key: args.p_key, fingerprint: args.p_fingerprint, status: args.p_status, snoozed_until: args.p_snoozed_until }]
    return route.fulfill({ status: 204 })
  })
  await page.goto('/kartlar?tracking=1&story=expense-tracking#islem-takibi')
  const panel = page.getByRole('region', { name: 'İşlem takibi', exact: true })
  await expect(panel.getByRole('heading', { name: 'İşlem hikâyesi ve iade takibi' })).toBeVisible()
  await expect(panel.getByText('SMS kaynağından kaydedildi', { exact: true })).toBeVisible()
  await panel.getByText('Bakiye neden değişti?', { exact: true }).click()
  await expect(panel.getByText('Test para girişi', { exact: false })).toBeVisible()
  await expect(panel.getByText(/açıklanamayan fark:/)).toHaveCount(0)
  await panel.getByRole('button', { name: 'İadeyi takibe al', exact: true }).click()
  await expect(panel.getByText('İade takibe alındı; hesap bakiyesi değişmedi.')).toBeVisible()
  await panel.getByRole('button', { name: 'Bu hareketin iade olduğunu onayla' }).click()
  await expect(panel.getByText('İade mevcut harekete bağlandı; bakiye yeniden değiştirilmedi.')).toBeVisible()
  await panel.getByText('Kapanan iade takipleri', { exact: true }).click()
  await expect(panel.getByText(/Mevcut hareketle eşleştirildi/)).toBeVisible()
  for (let i = 0; i < 3; i++) await panel.getByRole('button', { name: 'Bu adımı kontrol ettim', exact: true }).click()
  await expect(panel.getByText(/Bu haftanın üç kontrolü kaydedildi/)).toBeVisible()
  await page.reload()
  await expect(panel.getByText(/Bu haftanın üç kontrolü kaydedildi/)).toBeVisible()
  expect(writes.find(row => row.name === 'track_expense_refund')?.args).toMatchObject({ p_expense_id: expense.id, p_amount: 100 })
  expect(writes.find(row => row.name === 'match_tracked_refund')?.args).toEqual({ p_refund_id: 'refund-1', p_kind: 'account', p_event_id: 'deposit-1' })
  expect(writes.filter(row => row.name === 'set_activity_review')).toHaveLength(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await panel.screenshot({ path: testInfo.outputPath('islem-takibi-320.png') })
})

test('Özet takip başlangıcını yalnız açık kullanıcı eylemiyle kaydeder', async ({ page }) => {
  await mockApp(page, 'light')
  const writes: Record<string, unknown>[] = []
  await page.route('**/rest/v1/rpc/acknowledge_activity', route => {
    writes.push(route.request().postDataJSON())
    return route.fulfill({ status: 500, json: { message: 'Test: kayıt reddedildi.' } })
  })
  await page.goto('/?v2=0')
  const summary = page.getByRole('region', { name: 'Son baktığından beri' })
  await expect(summary.getByRole('button', { name: 'Değişiklik takibini başlat' })).toBeVisible()
  expect(writes).toHaveLength(0)
  await summary.getByRole('button', { name: 'Değişiklik takibini başlat' }).click()
  await expect(summary.getByRole('alert')).toContainText('kayıt reddedildi')
  await expect(summary.getByRole('button', { name: 'Değişiklik takibini başlat' })).toBeVisible()
  expect(writes).toHaveLength(1)
})

test('aylık kart kontrolü tamamlanır ve yeniden açılır', async ({page}) => {
  await mockApp(page, 'light', {card_expenses:[{...expense, spent_at:'2026-09-19'}]})
  await page.goto('/kartlar?tracking=1#islem-takibi')
  await page.clock.resume()
  await page.getByText(/Aylık kart kontrolü · 2026-09/).click()
  await expect(page.getByText(/1 kesinleşmiş alışveriş/)).toBeVisible()
  await page.getByRole('button',{name:'Aylık kontrolü tamamla'}).click()
  await page.getByRole('button',{name:'Aylık kontrolü yeniden aç'}).click()
  await expect(page.getByRole('button',{name:'Aylık kontrolü tamamla'})).toBeVisible()
})
