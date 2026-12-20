import { AssetRecovery } from '../components/AssetRecovery'
import { useState } from 'react'
import { SimpleModal } from '../components/SimpleModal'
import { Button } from '../components/ui/button'
import { deleteAssetsByCategory } from '../data/repositories/crudRepo'
import { GOLD_LEDGER_SOURCE } from '../utils/goldLedger'
import type { Asset, AssetCategory } from '../types/database'

export const stockDeleteNotice = 'Seçilen hisse kayıtları kalıcı olarak silinir. Bağlı işlemler geçmişte kalır, güncel portföy ve getiri hesabından çıkar. Satış kaydı oluşmaz, banka bakiyen değişmez.'

type Props = {
  assets: Asset[]
  onDeleted: () => Promise<void>
  setPageError: (message: string) => void
}

export function AssetBulkDelete({ assets, onDeleted, setPageError }: Props) {
  const [step, setStep] = useState<'closed' | 'select' | 'confirm'>('closed')
  const [ids, setIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [chosen, setChosen] = useState<AssetCategory>('Hisse')
  const eligible = assets.filter(asset => asset.source !== GOLD_LEDGER_SOURCE && asset.category !== 'Altın')
  const categories = [...new Set(eligible.map(asset => asset.category))].filter(category => category !== 'Altın')
  const category = categories.find(value => value === chosen) ?? categories[0]
  const rows = eligible.filter(asset => asset.category === category)
  const selected = rows.filter(asset => ids.includes(asset.id))
  const all = selected.length === rows.length
  const confirming = step === 'confirm'

  function close() {
    setStep('closed')
    setIds([])
    setError('')
  }

  async function remove() {
    if (busy || !confirming || !selected.length) return
    setBusy(true)
    setError('')
    try {
      const result = await deleteAssetsByCategory(category, selected.map(asset => asset.id))
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      close()
      try {
        await onDeleted()
        if (result.data !== selected.length) setPageError(`${result.data} varlık silindi. Kalan kayıtları kontrol et.`)
      } catch {
        setPageError('Silme tamamlandı ancak liste yenilenemedi. Sayfayı yenile.')
      }
    } catch {
      setError('Silme sonucu doğrulanamadı. Listeyi yenileyip kontrol et.')
    } finally {
      setBusy(false)
    }
  }

  if (!rows.length) return null
  return (
    <>
      <Button variant="outline" onClick={() => setStep('select')}>Varlıkları toplu sil</Button>
      <SimpleModal
        title={confirming ? `${selected.length} varlık silinsin mi? (${category})` : 'Silinecek varlıkları seç'}
        open={step !== 'closed'} busy={busy} onClose={close}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={close}>Vazgeç</Button>
            {confirming ? (
              <Button variant="destructive" disabled={busy || !selected.length} onClick={() => void remove()}>
                {busy ? 'Siliniyor…' : 'Kalıcı olarak sil'}
              </Button>
            ) : (
              <Button disabled={!selected.length} onClick={() => setStep('confirm')}>Devam et ({selected.length})</Button>
            )}
          </div>
        }
      >
        {confirming ? (
          <div className="space-y-3 text-sm">
            <p>{category === 'Hisse' ? stockDeleteNotice : 'Satış kaydı oluşmaz, banka bakiyen değişmez.'}</p>
            <p>Seçilen varlıklar, değer geçmişleri ve birikim hedefleriyle bağlantıları kalıcı olarak silinir. Bu işlem geri alınamaz.</p>
            <AssetRecovery ids={selected.map(row => row.id)} busy={busy} setBusy={setBusy} />
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button variant="outline" disabled={busy} onClick={() => { setError(''); setStep('select') }}>Seçimi değiştir</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm">Varlık türü
              <select className="ml-2 min-h-11 rounded-lg border border-line bg-raised px-3" value={category}
                onChange={event => { setChosen(event.target.value as AssetCategory); setIds([]) }}>
                {categories.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
            <Button variant="outline" onClick={() => setIds(all ? [] : rows.map(asset => asset.id))}>
              {all ? 'Seçimi temizle' : `Tümünü seç (${rows.length})`}
            </Button>
          </div>
        )}
        <ul className="mt-3 divide-y divide-line">
          {(confirming ? selected : rows).map(asset => (
            <li key={asset.id}>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                {!confirming && <input type="checkbox" className="size-5 accent-primary" checked={ids.includes(asset.id)}
                  onChange={() => setIds(current => current.includes(asset.id)
                    ? current.filter(id => id !== asset.id) : [...current, asset.id])} />}
                {asset.name}{asset.symbol && asset.symbol !== asset.name ? ` · ${asset.symbol}` : ''}
              </label>
            </li>
          ))}
        </ul>
      </SimpleModal>
    </>
  )
}
