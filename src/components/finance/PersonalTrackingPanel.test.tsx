// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BalancePrivacyProvider } from '../../hooks/useBalancePrivacy'
import type { PersonalTrackingEntry } from '../../types/database'
import { PersonalTrackingPanel } from './PersonalTrackingPanel'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), save: vi.fn(), remove: vi.fn() }))
vi.mock('../../data/repositories/crudRepo', () => ({
  fetchCrudRows: mocks.fetch, saveCrudRow: mocks.save, deleteCrudRow: mocks.remove,
}))
vi.mock('../../auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }))

const entry: PersonalTrackingEntry = {
  id: 'track-1', user_id: 'user-1', created_at: '2026-10-13T10:00:00Z', updated_at: '2026-10-13T10:00:00Z',
  person_name: 'Kardeşim', amount: 2500.25, occurred_on: '2026-10-13', note: 'Tamir',
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(<QueryClientProvider client={client}><MemoryRouter>
    <BalancePrivacyProvider><PersonalTrackingPanel /></BalancePrivacyProvider>
  </MemoryRouter></QueryClientProvider>)
}

afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  mocks.fetch.mockResolvedValue({ ok: true, data: [] })
  mocks.save.mockResolvedValue({ ok: true, data: entry })
  mocks.remove.mockResolvedValue({ ok: true, data: undefined })
})

describe('Sadece takip formu ve listesi', () => {
  it('ekleme, düzenleme ve silme sonrası kişi toplamını yeniler; yalnız takip tablosuna yazar', async () => {
    mount()
    await screen.findByText('Henüz takip kaydı yok')
    fireEvent.click(screen.getAllByRole('button', { name: 'Takip kaydı ekle' })[0])
    fireEvent.change(screen.getByLabelText(/^Kişi/), { target: { value: ' Kardeşim ' } })
    fireEvent.change(screen.getByLabelText(/^Tutar/), { target: { value: '2500.25' } })
    fireEvent.change(screen.getByLabelText(/^Tarih/), { target: { value: '2026-10-13' } })
    fireEvent.change(screen.getByLabelText('Açıklama'), { target: { value: ' Tamir ' } })
    mocks.fetch.mockImplementation(async (table) => ({ ok: true, data: table === 'personal_tracking_entries' ? [entry] : [] }))
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    await waitFor(() => expect(mocks.save).toHaveBeenCalledExactlyOnceWith('personal_tracking_entries', {
      user_id: 'user-1', person_name: 'Kardeşim', amount: 2500.25, occurred_on: '2026-10-13', note: 'Tamir', linked_card_id: null,
    }, null))
    await screen.findByText('Kişi başına toplam · sadece takip')
    expect(screen.getByText('2.500,25 ₺', { selector: 'dd' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Tahsilat kaydet|Ödeme kaydet|1 ay ertele/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Kardeşim işlemleri' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Düzenle' }))
    expect((screen.getByLabelText('Açıklama') as HTMLTextAreaElement).value).toBe('Tamir')
    fireEvent.change(screen.getByLabelText(/^Tutar/), { target: { value: '3000.50' } })
    mocks.fetch.mockImplementation(async (table) => ({ ok: true, data: table === 'personal_tracking_entries' ? [{ ...entry, amount: 3000.5 }] : [] }))
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    await screen.findByText('3.000,50 ₺', { selector: 'dd' })
    expect(mocks.save).toHaveBeenLastCalledWith('personal_tracking_entries', expect.objectContaining({ amount: 3000.5 }), entry.id)

    fireEvent.click(screen.getByRole('button', { name: 'Kardeşim işlemleri' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sil' }))
    mocks.fetch.mockResolvedValue({ ok: true, data: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Sil' }))
    await screen.findByText('Henüz takip kaydı yok')
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith('personal_tracking_entries', entry.id)
    expect(mocks.fetch.mock.calls.every(([table]) => ['personal_tracking_entries', 'cards', 'card_statement_archives'].includes(table))).toBe(true)
  })

  it('kart bağlantısını kaydeder, açık ekstreyi dışlar ve sonradan ödeneni yeniler', async () => {
    const card = { id: 'card-1', bank_name: 'Banka', card_name: 'Kardeşimin kartı', card_type: 'kredi_karti' }
    let paid = false
    mocks.fetch.mockImplementation(async (table) => ({ ok: true, data:
      table === 'cards' ? [card] : table === 'card_statement_archives' ? [
        { card_id: card.id, status: 'paid', statement_debt_amount: 100.25 },
        { card_id: card.id, status: paid ? 'paid' : 'open', statement_debt_amount: 250 },
        { card_id: 'other', status: 'paid', statement_debt_amount: 999 },
      ] : [{ ...entry, linked_card_id: card.id }],
    }))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(<QueryClientProvider client={client}><MemoryRouter><BalancePrivacyProvider>
      <PersonalTrackingPanel />
    </BalancePrivacyProvider></MemoryRouter></QueryClientProvider>)
    await screen.findByText('100,25 ₺', { selector: 'dd' })
    fireEvent.click(screen.getByRole('button', { name: 'Kardeşim işlemleri' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Düzenle' }))
    expect(screen.queryByLabelText(/^Tutar/)).toBeNull()
    expect((screen.getByLabelText('Takip şekli') as HTMLSelectElement).value).toBe('card')
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('personal_tracking_entries',
      expect.objectContaining({ linked_card_id: card.id, amount: entry.amount }), entry.id))
    paid = true
    await client.invalidateQueries({ queryKey: ['crud-rows', 'card_statement_archives'] })
    await screen.findByText('350,25 ₺', { selector: 'dd' })
  })

  it('yeni bağlantıda manuel tutar istemez; boş kart seçimini reddeder', async () => {
    mocks.fetch.mockImplementation(async (table) => ({ ok: true, data: table === 'cards'
      ? [{ id: 'c1', bank_name: 'Banka', card_name: 'Kart', card_type: 'kredi_karti' }] : [] }))
    mount()
    await screen.findByText('Henüz takip kaydı yok')
    fireEvent.click(screen.getAllByRole('button', { name: 'Takip kaydı ekle' })[0])
    fireEvent.change(screen.getByLabelText(/^Kişi/), { target: { value: 'Kardeşim' } })
    fireEvent.change(screen.getByLabelText('Takip şekli'), { target: { value: 'card' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    expect(await screen.findByText('Yüklenmiş bir kredi kartı seç.')).toBeTruthy()
    expect(mocks.save).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText(/^Kredi kartı/), { target: { value: 'c1' } })
    expect(screen.getByLabelText('Ödenmiş ekstre toplamı').textContent).toBe('0,00 ₺')
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('personal_tracking_entries',
      expect.objectContaining({ linked_card_id: 'c1', amount: 0 }), null))
  })

  it('ekstre okuması başarısızsa yanıltıcı sıfır toplamı göstermez', async () => {
    mocks.fetch.mockImplementation(async (table) => table === 'card_statement_archives'
      ? { ok: false, error: { message: 'Bağlantı hatası' } }
      : { ok: true, data: table === 'personal_tracking_entries' ? [{ ...entry, linked_card_id: 'c1' }] : [] })
    mount()
    await screen.findByText('Kart ve ekstre bilgileri yüklenmeden kişi toplamı gösterilemiyor.')
    expect(screen.queryByText('0,00 ₺')).toBeNull()
    expect(screen.getByRole('button', { name: 'Yeniden dene' })).toBeTruthy()
  })

  it('boş ad ve sıfır tutarı kaydetmez', async () => {
    mount()
    await screen.findByText('Henüz takip kaydı yok')
    fireEvent.click(screen.getAllByRole('button', { name: 'Takip kaydı ekle' })[0])
    fireEvent.change(screen.getByLabelText(/^Kişi/), { target: { value: '   ' } })
    fireEvent.change(screen.getByLabelText(/^Tutar/), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))
    expect(await screen.findByText('Kişi adını yaz.')).toBeTruthy()
    expect(screen.getByText('Sıfırdan büyük bir tutar gir.')).toBeTruthy()
    expect(mocks.save).not.toHaveBeenCalled()
  })

  it('gizlilik modunda hem kayıt tutarını hem kişi toplamını maskeler', async () => {
    window.localStorage.setItem('financeproject.balancePrivacy', 'hidden')
    mocks.fetch.mockImplementation(async (table) => ({ ok: true, data: table === 'personal_tracking_entries' ? [entry] : [] }))
    mount()
    await screen.findByText('Kişi başına toplam · sadece takip')
    expect(screen.getByText('••••', { selector: 'dd' })).toBeTruthy()
    expect(document.body.textContent).not.toContain('2.500,25')
  })
})
