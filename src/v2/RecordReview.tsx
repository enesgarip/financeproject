import type { FormField } from '../components/CrudPage'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { formatCurrency, parseNumberStrict } from '../utils/formatCurrency'
import { formatDate } from '../utils/date'

type Values = Record<string, string>

export function RecordReview({ fields, initial, values, editing }: {
  fields: FormField[]
  initial: Values
  values: Values
  editing: boolean
}) {
  const { hidden, maskText } = useBalancePrivacy()
  function display(field: FormField, value: string) {
    if (!value?.trim()) return 'Boş'
    if (field.type === 'select') return maskText(field.options?.find(o=>o.value===value)?.label ?? value)
    if (field.type === 'date') return formatDate(value)
    if (field.type === 'day') return 'Her ayın ' + value + '. günü'
    if (field.type === 'money') return hidden ? '••••' : formatCurrency(parseNumberStrict(value))
    if (field.type === 'number') return hidden ? '••••' : Number(value).toLocaleString('tr-TR',{maximumFractionDigits:20})
    return maskText(value)
  }
  const rows = fields.filter(field => field.type !== 'computed' &&
    (editing ? (initial[field.name] ?? '') !== (values[field.name] ?? '') : values[field.name]?.trim()))
  return rows.length ? <dl className="v-review">
    {rows.map(field => <div key={field.name}>
      <dt>{field.label}</dt>
      <dd>
        {editing && <span>Önceki değer · {display(field, initial[field.name])}</span>}
        {display(field, values[field.name])}
      </dd>
    </div>)}
  </dl> : <p className="text-sm text-ink-muted">Görünür alanlarda değişiklik yok.</p>
}
