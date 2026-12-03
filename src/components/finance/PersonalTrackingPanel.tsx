import { useCrudRows } from '../../app/useCrudRows'
import { CrudPage, type FormField } from '../CrudPage'
import { LineGroup, LineRow, SectionEyebrow } from '../serit'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { PersonalTrackingEntry } from '../../types/database'
import { dateInputValue, formatDate } from '../../utils/date'
import { parseNumber } from '../../utils/formatCurrency'
import { greaterThanTL, roundTL } from '../../utils/money'
import { paidTrackingAmount, summarizePersonalTracking } from '../../utils/personalTracking'

const fields: FormField[] = [
  { name: 'person_name', label: 'Kişi', type: 'text', required: true },
  { name: 'amount', visibleWhen: { field: 'tracking_mode', value: 'manual' }, label: 'Tutar (₺)', type: 'number', min: '0.01', step: '0.01', required: true },
  { name: 'occurred_on', label: 'Tarih', type: 'date', required: true },
  { name: 'note', label: 'Açıklama', type: 'textarea' },
]

export function PersonalTrackingPanel() {
  const { formatAmount } = useBalancePrivacy()
  const cards = useCrudRows('cards', 'card_name', true)
  const archives = useCrudRows('card_statement_archives', 'statement_date', false)
  const sourcesReady = cards.isSuccess && archives.isSuccess
  const amountFor = (row: Pick<PersonalTrackingEntry, 'amount' | 'linked_card_id'>) => paidTrackingAmount(row, archives.data ?? [])
  const formFields: FormField[] = [
    fields[0],
    { name: 'tracking_mode', label: 'Takip şekli', type: 'select', options: [
      { value: 'manual', label: 'Elle tutar gir' },
      { value: 'card', label: 'Kartın ödenmiş ekstrelerini takip et' },
    ] },
    { name: 'linked_card_id', label: 'Kredi kartı', type: 'select', required: true,
      visibleWhen: { field: 'tracking_mode', value: 'card' },
      options: [{ value: '', label: 'Kart seç' }, ...(cards.data ?? [])
        .filter((card) => card.card_type === 'kredi_karti')
        .map((card) => ({ value: card.id, label: `${card.bank_name} · ${card.card_name}` }))],
      hint: () => sourcesReady ? 'Tüm dönemlerdeki tamamen ödenmiş ekstreler toplanır. Açık ve kısmen ödenmiş ekstreler dahil edilmez.'
        : 'Kart ve ekstre bilgileri henüz yüklenemedi. Yeniden dene.',
    },
    { name: 'paid_total', label: 'Ödenmiş ekstre toplamı', type: 'computed',
      visibleWhen: { field: 'tracking_mode', value: 'card' },
      compute: (values) => sourcesReady && values.linked_card_id
        ? amountFor({ amount: 0, linked_card_id: values.linked_card_id }) : null,
      formatComputed: (value) => value === null ? '—' : formatAmount(value),
    },
    ...fields.slice(1),
  ]
  return (
    <section aria-label="Sadece takip" className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-muted">
        Geri beklemediğin ödemeleri kişi, tutar ve açıklamayla sakla. Bu kayıtlar borç, alacak,
        bakiye ve bütçe hesaplarına katılmaz; hesap veya kart hareketi oluşturmaz.
      </p>
      {cards.isError || archives.isError ? <p role="alert" className="text-sm text-ink-muted">
        Kart bilgileri yüklenemedi. <button type="button" className="underline"
          onClick={() => { void cards.refetch(); void archives.refetch() }}>Yeniden dene</button>
      </p> : null}
      <CrudPage
        table="personal_tracking_entries"
        pageTitle="Sadece takip"
        addLabel="Takip kaydı ekle"
        formDescription="Bu kayıt yalnızca hatırlamak içindir; finansal hesaplarını etkilemez."
        fields={formFields}
        emptyTitle="Henüz takip kaydı yok"
        emptyDescription="Birisi için yaptığın ve geri istemediğin ödemeleri burada saklayabilirsin."
        orderBy="occurred_on"
        orderAscending={false}
        getInitialValues={(row?: PersonalTrackingEntry) => ({
          person_name: row?.person_name ?? '',
          tracking_mode: row?.linked_card_id ? 'card' : 'manual',
          linked_card_id: row?.linked_card_id ?? '',
          amount: row?.amount ?? '',
          occurred_on: row?.occurred_on ?? dateInputValue(new Date()),
          note: row?.note ?? '',
        })}
        validateForm={(formData) => {
          const errors: Record<string, string> = {}
          if (!String(formData.get('person_name') ?? '').trim()) errors.person_name = 'Kişi adını yaz.'
          const amount = parseNumber(formData.get('amount'))
          const linked = formData.get('tracking_mode') === 'card'
          if (linked && (!sourcesReady || !cards.data?.some((card) => card.id === formData.get('linked_card_id') && card.card_type === 'kredi_karti'))) {
            errors.linked_card_id = 'Yüklenmiş bir kredi kartı seç.'
          }
          if (!linked && (!Number.isFinite(amount) || !greaterThanTL(amount, 0))) errors.amount = 'Sıfırdan büyük bir tutar gir.'
          return errors
        }}
        mapForm={(formData, userId, editing) => ({
          user_id: userId,
          person_name: String(formData.get('person_name') ?? '').trim().replace(/\s+/g, ' '),
          linked_card_id: formData.get('tracking_mode') === 'card' ? String(formData.get('linked_card_id')) : null,
          amount: formData.get('tracking_mode') === 'card' ? (editing?.amount ?? 0) : roundTL(parseNumber(formData.get('amount'))),
          occurred_on: String(formData.get('occurred_on') ?? ''),
          note: String(formData.get('note') ?? '').trim() || null,
        })}
        renderTitle={(row) => row.person_name}
        renderSubtitle={(row) => formatDate(row.occurred_on)}
        renderDetails={(row) => row.linked_card_id ? [
          `Tutar: ${sourcesReady ? formatAmount(amountFor(row)) : 'Ekstre toplamı yüklenemedi'}`,
          `Bağlı kart: ${cards.data?.find((card) => card.id === row.linked_card_id)?.card_name ?? 'Yükleniyor'}`,
          'Yalnız tamamen ödenmiş ekstreler · otomatik',
        ] : [`Tutar: ${formatAmount(row.amount)}`]}
        listGridClassName="min-[760px]:grid-cols-1 xl:grid-cols-1"
        renderBeforeList={({ loading, rows }) => {
          if (loading || rows.length === 0) return null
          if (rows.some((row) => row.linked_card_id) && !sourcesReady) return <p role="status">Kart ve ekstre bilgileri yüklenmeden kişi toplamı gösterilemiyor.</p>
          return (
            <div>
              <SectionEyebrow>Kişi başına toplam · sadece takip</SectionEyebrow>
              <LineGroup>
                {summarizePersonalTracking(rows.map((row) => ({ ...row, amount: amountFor(row) }))).map((person) => (
                  <LineRow key={person.personName} title={person.personName}
                    subtitle={`${person.count} kayıt`} amount={person.total} />
                ))}
              </LineGroup>
            </div>
          )
        }}
      />
    </section>
  )
}
