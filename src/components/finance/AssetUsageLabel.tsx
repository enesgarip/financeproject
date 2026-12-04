import { useState } from 'react'
import { useInvalidateCrudRows } from '../../app/useCrudRows'
import { saveCrudRow } from '../../data/repositories/crudRepo'
import type { Asset } from '../../types/database'

/** Altın defteri dahil yalnız etiketi yazar; miktar/değer alanlarına dokunmaz. */
export function AssetUsageLabel({ asset }: { asset: Asset }) {
  const invalidate = useInvalidateCrudRows('assets')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  return <div className="mt-3 border-t border-line pt-3">
    <label className="block text-xs font-semibold text-ink-muted">
      Kullanım amacı
      <select aria-label={`${asset.name} kullanım amacı`} disabled={saving}
        value={asset.usage_label ?? ''}
        className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line-strong bg-raised px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        onChange={async (event) => {
          const next = (event.target.value || null) as Asset['usage_label']
          setSaving(true)
          setError('')
          try {
            const result = await saveCrudRow('assets', { usage_label: next }, asset.id)
            if (!result.ok) { setError(result.error.message ?? 'Etiket kaydedilemedi.'); return }
            await invalidate()
          } catch { setError('Etiket kaydedilemedi. Tekrar deneyebilirsin.') }
          finally { setSaving(false) }
        }}>
        <option value="">Belirtilmedi</option>
        <option value="spendable">Harcanabilir</option>
        <option value="emergency">Acil durumda kullanılabilir</option>
        <option value="long_term">Uzun vadeli</option>
      </select>
    </label>
    {saving ? <p role="status" className="mt-1 text-xs text-ink-muted">Kaydediliyor…</p> : null}
    {error ? <p role="alert" className="mt-1 text-xs text-destructive">{error}</p> : null}
  </div>
}
