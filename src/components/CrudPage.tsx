import { AssetRecovery } from './AssetRecovery'
import { useActionFeedback } from '../hooks/useActionFeedback'
import { v2 } from '../v2/enabled'
import { RecordReview } from '../v2/RecordReview'
import { QueryError } from './ui/query-error'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Check, ChevronDown, MoreVertical, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { crudRowsKey, useCrudRows, useInvalidateCrudRows } from '../app/useCrudRows'
import { useAuth } from '../auth/useAuth'
import { deleteCrudRow, saveCrudRow } from '../data/repositories/crudRepo'
import { cn, openNativePicker } from '../lib/utils'
import type { CrudTableName, InsertFor, RowFor, UpdateFor } from '../types/database'
import { parseNumberStrict } from '../utils/formatCurrency'
import { roundTL, toKurus } from '../utils/money'
import { normalizeSearchText } from '../utils/searchText'
import { EmptyState } from './EmptyState'
import { FormSection } from './finance/FinanceUI'
import { SimpleModal } from './SimpleModal'
import { Alert } from './ui/alert'
import { Button } from './ui/button'
import { ConfirmDialog } from './ui/confirm-dialog'
import { Input, Select, Textarea } from './ui/input'
import { Skeleton } from './ui/skeleton'

type FieldOption = {
  label: string
  value: string
}

type FormErrors = Record<string, string>
type SaveAction = 'create' | 'update'

type RowMeta = {
  title: string
  subtitle: string
  details: string[]
  note: string
  searchText: string
}

// Sorgu veri getirmeden önceki kararlı boş referans: her render'da yeni []
// üretmek rows'a bağlı useMemo'ları boşuna tazelerdi.
const EMPTY_ROWS: never[] = []

/** Extra data threaded into a form so computed fields can react to it (e.g. live market rates). */
export type FieldContext = unknown

export type FieldVisibility =
  | { field: string; value: string | string[] }
  | ((values: Record<string, string>) => boolean)

export type FormField = {
  name: string
  label: string
  type: 'text' | 'number' | 'money' | 'date' | 'day' | 'select' | 'textarea' | 'computed'
  required?: boolean
  step?: string
  min?: string
  options?: FieldOption[]
  visibleWhen?: FieldVisibility
  /** type 'computed': derive a read-only value from current form values + context. */
  compute?: (values: Record<string, string>, context: FieldContext) => number | null
  /** type 'computed': format the derived value for display (defaults to String). */
  formatComputed?: (value: number | null) => string
  /** Optional helper line rendered under the field. */
  hint?: (values: Record<string, string>, context: FieldContext) => string | null
}

type CrudPageProps<T extends CrudTableName> = {
  table: T
  addLabel: string
  pageTitle?: string
  pageLabel?: string
  pageDescription?: string
  formDescription?: string
  fields: FormField[]
  emptyTitle: string
  emptyDescription: string
  orderBy?: keyof RowFor<T> & string
  orderAscending?: boolean
  getInitialValues: (row?: RowFor<T>) => Record<string, string | number>
  mapForm: (formData: FormData, userId: string, editing: RowFor<T> | null, context: FieldContext) => InsertFor<T> | UpdateFor<T>
  /** Arbitrary context (e.g. live market rates) forwarded to computed fields and mapForm. */
  fieldContext?: FieldContext
  /** `rows` = yüklü kayıtların tamamı; stok/bakiye gibi kayıtlar-arası kuralları
   *  doğrulamak için gerekir (ör. eldekinden fazla altın satılamaz). */
  validateForm?: (formData: FormData, values: Record<string, string>, editing: RowFor<T> | null, rows: RowFor<T>[]) => FormErrors
  afterSave?: (row: RowFor<T>, action: SaveAction, helpers: { reload: () => Promise<void>; setError: (message: string) => void; previousRow: RowFor<T> | null }) => Promise<void> | void
  deleteDescription?: (row: RowFor<T>) => string | undefined
  validateDelete?: (row: RowFor<T>, rows: RowFor<T>[]) => string | null
  afterDelete?: (row: RowFor<T> | null, helpers: { reload: () => Promise<void>; setError: (message: string) => void }) => Promise<void> | void
  renderTitle: (row: RowFor<T>) => string
  renderSubtitle?: (row: RowFor<T>) => string
  renderDetails: (row: RowFor<T>) => string[]
  getCardClassName?: (row: RowFor<T>, rows: RowFor<T>[]) => string
  getDetailClassName?: (row: RowFor<T>, rows: RowFor<T>[]) => string
  getCardStyle?: (row: RowFor<T>, rows: RowFor<T>[]) => CSSProperties
  getDetailStyle?: (row: RowFor<T>, rows: RowFor<T>[]) => CSSProperties
  groupBy?: (row: RowFor<T>) => string
  /**
   * Görünür kayıt sayısı bu eşiğin ALTINDAYSA grup başlıkları çizilmez (düz liste).
   * Yalnız sınıflandırma amaçlı gruplarda kullan (kategori vb.); semantik bilgi
   * taşıyan gruplar (ortak limit, kapalı kayıtlar) eşiksiz kalmalı.
   */
  flattenGroupsBelow?: number
  /** Sunucu sıralamasının üstüne istemci tarafı sıralama (örn. açıklar vadeye, kapananlar tarihe göre). */
  sortRows?: (rows: RowFor<T>[]) => RowFor<T>[]
  getGroupClassName?: (group: string) => string
  /** Route-specific card density while preserving the shared list/group behavior. */
  listGridClassName?: string
  /**
   * Bu isimdeki gruplar listenin sonuna alınır ve varsayılan kapalı,
   * tıklayınca açılan bir "Tamamlananlar (N)" bölümü olarak çizilir
   * (taksitli harcamalardaki tamamlananlar deseniyle aynı).
   */
  collapsibleGroups?: string[]
  canEditRow?: (row: RowFor<T>, rows: RowFor<T>[]) => boolean
  canDeleteRow?: (row: RowFor<T>, rows: RowFor<T>[]) => boolean
  renderRowActions?: (row: RowFor<T>, helpers: { reload: () => Promise<void>; setError: (message: string) => void; rows: RowFor<T>[] }) => ReactNode
  renderMenuActions?: (row: RowFor<T>, helpers: { reload: () => Promise<void>; setError: (message: string) => void; rows: RowFor<T>[]; closeMenu: () => void }) => ReactNode
  renderExtra?: (row: RowFor<T>, helpers: { reload: () => Promise<void>; setError: (message: string) => void; rows: RowFor<T>[] }) => ReactNode
  renderCard?: (
    row: RowFor<T>,
    helpers: {
      meta: RowMeta
      reload: () => Promise<void>
      setError: (message: string) => void
      rows: RowFor<T>[]
      menu: ReactNode
      rowActions: ReactNode
    },
  ) => ReactNode
  renderBeforeList?: (helpers: { loading: boolean; rows: RowFor<T>[]; visibleRows: RowFor<T>[]; reload: () => Promise<void>; setError: (message: string) => void }) => ReactNode
  renderAfterList?: (helpers: { loading: boolean; rows: RowFor<T>[]; reload: () => Promise<void>; setError: (message: string) => void }) => ReactNode
  /** false ise dahili kayıt listesi (kart ızgarası) gizlenir; sayfa içi sekmeler için kullanılır. */
  listDisclosure?: string
  showList?: boolean
  /** Ayrıntı görünümü listenin arama/ekleme araçlarını göstermez. */
  showToolbar?: boolean
  /** Yalnız sunumu filtreler; helpers.rows tam veri kümesini korur. */
  overviewSelector?: {
    label: string
    all: string
    option: (row: RowFor<T>) => { value: string; label: string }
  }
  listFilter?: (row: RowFor<T>) => boolean
}

export function CrudPage<T extends CrudTableName>({
  table,
  addLabel,
  pageTitle,
  // pageLabel/pageDescription artık çizilmiyor: sayfa başlığı kabukta (Layout).
  // Prop olarak duruyorlar ki 10+ çağıran sayfa tek tek düzenlenmesin.
  fields,
  formDescription,
  emptyTitle,
  emptyDescription,
  orderBy = 'created_at' as keyof RowFor<T> & string,
  orderAscending,
  getInitialValues,
  mapForm,
  fieldContext,
  validateForm,
  afterSave,
  afterDelete,
  deleteDescription,
  validateDelete,
  renderTitle,
  renderSubtitle,
  renderDetails,
  getCardClassName,
  getDetailClassName,
  getCardStyle,
  getDetailStyle,
  groupBy,
  flattenGroupsBelow,
  sortRows,
  getGroupClassName,
  listGridClassName,
  collapsibleGroups,
  canEditRow,
  canDeleteRow,
  renderRowActions,
  renderMenuActions,
  renderExtra,
  renderCard,
  renderBeforeList,
  renderAfterList,
  listDisclosure,
  showList = true,
  showToolbar = true,
  overviewSelector,
  listFilter,
}: CrudPageProps<T>) {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const notify = useActionFeedback()
  const queryClient = useQueryClient()
  // Sıralama varsayılanı anahtara da girdiği için TEK yerde çözülür.
  const ascending = orderAscending ?? (orderBy.includes('date') || orderBy.includes('day'))
  const rowsQuery = useCrudRows(table, orderBy, ascending)
  const rows = rowsQuery.data ?? EMPTY_ROWS
  const loading = rowsQuery.isPending
  const [reviewing, setReviewing] = useState(false)
  const [initialValues, setInitialValues] = useState<Record<string,string>>({})
  const deletingRef = useRef(false)
  const [deleteError, setDeleteError] = useState('')
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<RowFor<T> | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [listExpanded, setListExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const deletingRow = deleteId ? rows.find(row => row.id === deleteId) : null
  const [deleting, setDeleting] = useState(false)
  const visibleFields = fields.filter((field) => isFieldVisible(field, formValues))
  const requiredFields = visibleFields.filter(field => field.required && field.type !== 'computed')
  const missing = requiredFields.filter(field => !formValues[field.name]?.trim())
  useEffect(() => {
    if (!modalOpen || !formError) return
    const form = formRef.current
    const firstInvalid = Object.keys(formErrors).length ? form?.querySelector<HTMLElement>('[aria-invalid="true"]') : null
    if (firstInvalid) {
      firstInvalid.closest('[data-crud-field]')?.scrollIntoView({ block: 'nearest' })
      firstInvalid.focus({ preventScroll: true })
    } else {
      form?.querySelector('[role="alert"]')?.scrollIntoView({ block: 'nearest' })
    }
  }, [formErrors, formError, modalOpen])
  const normalizedQuery = normalizeSearchText(query)
  const rowMeta = useMemo(() => {
    const map = new Map<string, RowMeta>()

    for (const row of rows) {
      const title = renderTitle(row)
      const subtitle = renderSubtitle?.(row) ?? ''
      const details = renderDetails(row)
      const note = 'note' in row && row.note ? String(row.note) : ''
      map.set(row.id, {
        title,
        subtitle,
        details,
        note,
        searchText: normalizeSearchText([title, subtitle, ...details, note].join(' ')),
      })
    }

    return map
  }, [renderDetails, renderSubtitle, renderTitle, rows])
  // Özet ve liste aynı seçimi izler. Metin araması yalnızca listeyi daraltır.
  const [selection, setSelection] = useState('')
  const options = new Map<string, string>()
  if (overviewSelector) {
    for (const row of rows) {
      const option = overviewSelector.option(row)
      options.set(option.value, option.label)
    }
  }
  const selected = options.size > 1 && options.has(selection) ? selection : ''
  const overviewRows = useMemo(() => selected && overviewSelector
    ? rows.filter(row => overviewSelector.option(row).value === selected)
    : rows, [rows, selected, overviewSelector])
  const listRows = useMemo(() => listFilter ? overviewRows.filter(listFilter) : overviewRows, [listFilter, overviewRows])
  const visibleRows = useMemo(() => {
    const filtered = normalizedQuery && showToolbar ? listRows.filter((row) => rowMeta.get(row.id)?.searchText.includes(normalizedQuery)) : listRows
    return sortRows ? sortRows(filtered) : filtered
  }, [normalizedQuery, rowMeta, listRows, sortRows, showToolbar])
  const groupedVisibleRows = useMemo(() => {
    // Az kayıtta grup başlıkları gürültü olur; eşik altında düz listeye in.
    const flatten = flattenGroupsBelow !== undefined && visibleRows.length < flattenGroupsBelow
    const groups = groupRows(visibleRows, flatten ? undefined : groupBy)
    if (!collapsibleGroups?.length) return groups
    // Katlanabilir gruplar (örn. tamamlananlar) her zaman listenin sonunda dursun.
    return [
      ...groups.filter(({ group }) => !collapsibleGroups.includes(group)),
      ...groups.filter(({ group }) => collapsibleGroups.includes(group)),
    ]
  }, [collapsibleGroups, flattenGroupsBelow, groupBy, visibleRows])
  const [openCollapsibleGroups, setOpenCollapsibleGroups] = useState<Set<string>>(new Set())

  const toggleCollapsibleGroup = useCallback((group: string) => {
    setOpenCollapsibleGroups((current) => {
      const next = new Set(current)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })
  }, [])

  useEffect(() => {
    function handleClickOutside() {
      setMenuOpenId(null)
    }

    if (menuOpenId) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [menuOpenId])

  // `reload` sözleşmesi eskisiyle aynı: dönen promise liste tazelenince çözülür.
  // Yükleme hatası artık sorgu state'inden okunur (yazma hataları `error`'da kalır).
  const reload = useInvalidateCrudRows(table)
  const loadError = rowsQuery.error ? (rowsQuery.error.message || 'Kayıtlar yüklenemedi.') : ''

  const openCreate = useCallback(() => {
    setEditing(null)
    const values = toFormValues(getInitialValues())
    setInitialValues(values)
    setReviewing(false)
    setFormValues(values)
    setFormErrors({})
    setFormError('')
    setModalOpen(true)
  }, [getInitialValues])

  const openedCreateLocation = useRef<string | null>(null)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('new') !== '1' || openedCreateLocation.current === location.key) return

    const openTimer = window.setTimeout(() => {
      // Router replace tamamlanmadan gelen bir render aynı açma isteğini yinelememeli.
      openedCreateLocation.current = location.key
      openCreate()
      params.delete('new')
      navigate(
        {
          pathname: location.pathname,
          search: params.toString() ? `?${params.toString()}` : '',
        },
        { replace: true },
      )
    }, 0)

    return () => window.clearTimeout(openTimer)
  }, [location.key, location.pathname, location.search, navigate, openCreate])

  function openEdit(row: RowFor<T>) {
    setEditing(row)
    const values = toFormValues(getInitialValues(row))
    setInitialValues(values)
    setReviewing(false)
    setFormValues(values)
    setFormErrors({})
    setFormError('')
    setModalOpen(true)
  }

  function updateFormValue(name: string, value: string) {
    setFormValues((current) => ({ ...current, [name]: value }))
    setFormErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
    setFormError('')
  }

  async function confirmDelete() {
    if (!deleteId || deletingRef.current) return
    const deletedRow = rows.find(row => row.id === deleteId)
    if (!deletedRow || !(canDeleteRow?.(deletedRow, rows) ?? true)) {
      setError('Bu kayıt artık silinemiyor. Listeyi kontrol et.')
      setDeleteId(null)
      return
    }
    const validationError = validateDelete?.(deletedRow, rows)
    if (validationError) { setError(validationError); setDeleteId(null); return }
    deletingRef.current = true
    setDeleting(true)
    setDeleteError('')
    try {
      const deleteResult = await deleteCrudRow(table, deleteId)
      if (!deleteResult.ok) {
        setDeleteError(deleteResult.error.message ?? 'Kayıt silinemedi.')
        return
      }
      try {
        await afterDelete?.(deletedRow, { reload, setError })
      } catch (deleteFollowUpError) {
        setError(deleteFollowUpError instanceof Error ? deleteFollowUpError.message : 'Silme sonrası işlem tamamlanamadı.')
      }

      // Satır anında düşer (eski davranış); arka plan invalidation eski desenin
      // "silme reload yapmaz, türetilmiş veri bayatlar" tuzağını da kapatır.
      queryClient.setQueryData<RowFor<T>[]>(crudRowsKey(table, user?.id, orderBy, ascending), (current) =>
        current?.filter((row) => row.id !== deleteId),
      )
      void reload()
      setDeleteId(null)
    } catch {
      setDeleteError('Silme sonucu doğrulanamadı. Listeyi yenileyip kaydı kontrol et.')
      void reload()
    } finally {
      deletingRef.current = false
      setDeleting(false)
    }
  }

  async function handleSubmit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!user || submitting.current || !formRef.current) return
    if (!event && !reviewing) return
    const formData = new FormData(formRef.current)
    const validationErrors = {
      ...validateFields(visibleFields, formData),
      ...(validateForm?.(formData, formValues, editing, rows) ?? {}),
    }
    if (Object.keys(validationErrors).length > 0) {
      setReviewing(false)
      setFormErrors(validationErrors)
      setFormError('Lütfen zorunlu alanları ve hatalı değerleri kontrol et.')
      return
    }

    if (v2 && event) {
      setReviewing(true)
      return
    }
    setReviewing(false)
    submitting.current = true
    setSaving(true)
    try {
      setError('')
      setFormError('')
      const payload = mapForm(formData, user.id, editing, fieldContext)
      const action: SaveAction = editing ? 'update' : 'create'

      const saveResult = await saveCrudRow(table, payload, editing?.id ?? null)

      if (!saveResult.ok) {
        setFormError(saveResult.error.message ?? 'Kayıt kaydedilemedi.')
        setSaving(false)
        return
      }

      const savedRow = saveResult.data
      if (savedRow) {
        // Ana INSERT başarıyla bitti: sonraki iş hata verirse aynı kimlikle devam et.
        if (overviewSelector) {
          setSelection(selected ? overviewSelector.option(savedRow).value : '')
          setQuery('')
        }
        if (listDisclosure) setListExpanded(true)
        setEditing(savedRow)
        try {
          await afterSave?.(savedRow, action, { reload, setError, previousRow: editing })
        } catch (saveError) {
          setFormError(`Kayıt kaydedildi; sonraki işlem tamamlanamadı. Aynı kayıtta yeniden deneyebilirsin. ${saveError instanceof Error ? saveError.message : ''}`)
          setSaving(false)
          return
        }
      }

      setModalOpen(false)
      setEditing(null)
      setFormErrors({})
      setSaving(false)
      notify(action === 'create' ? 'Kayıt eklendi.' : 'Değişiklikler kaydedildi.')
      await reload()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Kayıt tamamlanamadı; yeniden dene.')
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  if (loadError) return <QueryError title="Kayıtlar yüklenemedi" message={loadError} onRetry={() => void reload()} />
  return (
    <section className="flex flex-col gap-6">
      {error || loadError ? <Alert variant="destructive">{error || loadError}</Alert> : null}

      {/* Şerit: kahraman rakam ekranın EN ÜSTÜNDE durur, araç çubuğu onun altında.
          Sayfa başlığı/açıklaması artık kabukta (Layout) — burada tekrarlanmıyor,
          `pageTitle`/`pageLabel`/`pageDescription` yalnız erişilebilirlik başlığı
          ve arama etiketi için taşınıyor. */}
      {overviewSelector && options.size > 1 && (
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {overviewSelector.label}
          <select className="min-h-11 min-w-0 max-w-full flex-1 truncate rounded-xl border border-line-strong bg-raised px-3 text-ink sm:max-w-sm"
            value={selected} onChange={event => {
              setSelection(event.target.value)
              setQuery('')
            }}>
            <option value="">{overviewSelector.all}</option>
            {Array.from(options).sort((a, b) => a[1].localeCompare(b[1], 'tr')).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      )}
      {renderBeforeList ? renderBeforeList({ loading, rows: overviewRows, visibleRows, reload, setError }) : null}

      {/* Arama + ekleme çubuğu listeyle birlikte yaşar: liste gizliyken (Hesaplar
          sayfasının özet/işlem/ekstre sekmeleri) bu çubuk da görünmez — yoksa her
          sekmenin dibinde o sekmeyle ilgisiz bir "ekle" düğmesi duruyordu. */}
      {showList && showToolbar ? (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong pt-4">
        <p className="serit-eyebrow">
          {normalizedQuery ? `${visibleRows.length} / ${listRows.length} kayıt` : `${listRows.length} kayıt`}
        </p>
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
          <label className="relative block min-w-0 flex-1 sm:max-w-64">
            <span className="sr-only">{pageTitle ?? addLabel} içinde ara</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ara"
              className="pl-9 text-sm"
            />
          </label>
          <Button type="button" onClick={openCreate} className="h-11 shrink-0 gap-2 px-4">
            <Plus data-icon="inline-start" />
            {addLabel}
          </Button>
        </div>
      </div>
      ) : null}

      {showList && listDisclosure && listRows.length > 0 && !normalizedQuery && (
        <button type="button" aria-expanded={listExpanded} onClick={() => setListExpanded(!listExpanded)}
          className="flex min-h-12 w-full items-center justify-between rounded-xl border border-line bg-raised px-4 text-sm font-semibold text-primary">
          {listDisclosure} ({listRows.length})<span aria-hidden="true">{listExpanded ? '−' : '+'}</span>
        </button>
      )}
      {!showList || (listDisclosure && listRows.length && !listExpanded && !normalizedQuery) ? null : loading ? (
        <div className="grid gap-3 min-[760px]:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="rounded-2xl border border-line-strong bg-raised p-4 min-[390px]:p-5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="mt-3 h-3.5 w-1/2" />
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : listRows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={
            <Button type="button" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              {addLabel}
            </Button>
          }
        />
      ) : visibleRows.length === 0 ? (
        <EmptyState title="Eşleşen kayıt yok" description="Arama metnini temizleyerek tüm kayıtları tekrar görebilirsin." action={<Button type="button" variant="outline" onClick={() => setQuery('')}>Aramayı temizle</Button>} />
      ) : (
        <div className="flex flex-col gap-5">
          {groupedVisibleRows.map(({ group, items }) => {
            const isCollapsible = Boolean(!selected && groupBy && collapsibleGroups?.includes(group))
            const isGroupOpen = openCollapsibleGroups.has(group)
            const grid = (
              <div className={cn('grid gap-3 min-[760px]:grid-cols-2 xl:grid-cols-3', listGridClassName)}>
                {items.map((row) => {
                  const meta = rowMeta.get(row.id)
                  const title = meta?.title ?? renderTitle(row)
                  const subtitle = meta?.subtitle ?? renderSubtitle?.(row) ?? ''
                  const details = meta?.details ?? renderDetails(row)
                  const note = meta?.note ?? ('note' in row && row.note ? String(row.note) : '')
                  const editAllowed = canEditRow?.(row, rows) ?? true
                  const deleteAllowed = canDeleteRow?.(row, rows) ?? true
                  const hasMenu = Boolean(renderMenuActions || editAllowed || deleteAllowed)
                  const resolvedMeta: RowMeta = {
                    title,
                    subtitle,
                    details,
                    note,
                    searchText: meta?.searchText ?? normalizeSearchText([title, subtitle, ...details, note].join(' ')),
                  }
                  const rowMenu = hasMenu ? (
                    <RowMenu
                      label={`${title} işlemleri`}
                      open={menuOpenId === row.id}
                      onToggle={() => setMenuOpenId(menuOpenId === row.id ? null : row.id)}
                      onClose={() => setMenuOpenId(null)}
                    >
                      {renderMenuActions ? renderMenuActions(row, { reload, setError, rows, closeMenu: () => setMenuOpenId(null) }) : null}
                      {editAllowed ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={(e) => {
                            e.stopPropagation()
                            setMenuOpenId(null)
                            openEdit(row)
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                        >
                          <Pencil size={14} />
                          Düzenle
                        </button>
                      ) : null}
                      {deleteAllowed ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={(e) => {
                            e.stopPropagation()
                            setMenuOpenId(null)
                            setDeleteError('')
                            setDeleteId(row.id)
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 size={14} />
                          Sil
                        </button>
                      ) : null}
                    </RowMenu>
                  ) : null
                  const rowActions = renderRowActions ? (
                    <div className="mt-3 flex flex-wrap gap-2">{renderRowActions(row, { reload, setError, rows })}</div>
                  ) : null

                  if (renderCard) {
                    return (
                      <div key={row.id} data-card-id={row.id} className="min-w-0">
                        {renderCard(row, { meta: resolvedMeta, reload, setError, rows, menu: rowMenu, rowActions })}
                        {renderExtra ? renderExtra(row, { reload, setError, rows }) : null}
                      </div>
                    )
                  }

                  return (
                    <article
                      key={row.id}
                      data-card-id={row.id}
                      style={getCardStyle?.(row, rows)}
                      className={cn(
                        'min-w-0 rounded-2xl border bg-raised p-4 transition-all duration-250 hover:-translate-y-0.5 min-[390px]:p-5',
                        getCardClassName?.(row, rows) ?? 'border-line-strong',
                      )}
                    >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="whitespace-normal break-words [overflow-wrap:anywhere] text-base font-black text-ink">{title}</h2>
                      {subtitle ? (
                        <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
                      ) : null}
                    </div>
                    {/* Menü JSX'i TEK yerde (`rowMenu`): burada bir kopyası daha
                        vardı ve iki kopya birbirinden ayrışmıştı (44px vs 40px
                        genişlik) — denetim 2026-08-12 §3. */}
                    {rowMenu}
                  </div>
                  {rowActions}
                  <dl className="mt-4 grid grid-cols-1 gap-2 text-sm min-[390px]:grid-cols-2">
                    {details.map((detail) => {
                      const parsedDetail = splitDetail(detail)

                      return (
                        <div
                          key={detail}
                          style={getDetailStyle?.(row, rows)}
                          className={cn(
                            'min-w-0 rounded-xl border border-line bg-page px-3 py-2.5',
                            getDetailClassName?.(row, rows) ?? '',
                          )}
                        >
                          {parsedDetail ? (
                            <>
                              <dt className="finance-label break-words leading-tight">{parsedDetail.label}</dt>
                              <dd className="mt-1 break-words font-mono text-sm font-bold leading-snug text-ink">{parsedDetail.value}</dd>
                            </>
                          ) : (
                            <span className="break-words text-sm font-semibold text-ink">{detail}</span>
                          )}
                        </div>
                      )
                    })}
                  </dl>
                  {note ? <p className="mt-3 text-sm text-ink-muted">{note}</p> : null}
                  {renderExtra ? renderExtra(row, { reload, setError, rows }) : null}
                </article>
                  )
                })}
              </div>
            )

            if (isCollapsible) {
              return (
                <section key={group} className="rounded-xl border border-line-strong bg-raised">
                  <button
                    type="button"
                    onClick={() => toggleCollapsibleGroup(group)}
                    aria-expanded={isGroupOpen}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Check size={15} className="text-success" />
                      {group} ({items.length})
                    </span>
                    <ChevronDown size={16} className={`shrink-0 text-ink-muted transition-transform ${isGroupOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isGroupOpen ? <div className="border-t border-line-strong p-3">{grid}</div> : null}
                </section>
              )
            }

            return (
              <section key={group} className="flex flex-col gap-3">
                {/* 'all' = grupsuz sentinel (groupBy yok ya da flatten devrede); başlık çizilmez. */}
                {groupBy && group && group !== 'all' ? (
                  <div className="flex items-center gap-3 px-1 py-1">
                    <h2
                      className={cn('shrink-0 text-xs font-black uppercase text-ink-muted', getGroupClassName?.(group))}
                    >
                      {group}
                    </h2>
                    <span className="h-px flex-1 bg-gradient-to-r from-border via-border/60 to-transparent" />
                  </div>
                ) : null}
                {grid}
              </section>
            )
          })}
        </div>
      )}

      {renderAfterList ? renderAfterList({ loading, rows: overviewRows, reload, setError }) : null}

      <SimpleModal
        title={editing ? 'Kaydı düzenle' : addLabel}
        open={modalOpen}
        busy={saving}
        onClose={() => setModalOpen(false)}
        footer={<div className="grid gap-2">
          {requiredFields.length > 0 && <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs font-medium text-ink-muted">
            <span role="status">{missing.length ? `${missing.length} zorunlu alan boş` : 'Zorunlu alanlar dolu'}</span>
            {missing.length > 0 && <button type="button" disabled={saving} className="min-h-11 font-semibold text-primary" onClick={() => {
              const input = formRef.current?.elements.namedItem(missing[0].name)
              if (input instanceof HTMLElement) input.focus()
            }}>İlk boş alana git</button>}
          </div>}
          <Button type="submit" form={formId} disabled={saving} className="h-12 w-full">
            {saving ? 'Kaydediliyor...' : v2 ? 'Kontrol et' : 'Kaydet'}
          </Button>
        </div>}
      >
        <form id={formId} ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate aria-busy={saving}>
          {formError ? <Alert variant="destructive">{formError}</Alert> : null}
          <FormSection
            title={editing ? 'Kayıt bilgileri' : 'Yeni kayıt bilgileri'}
            description={formDescription ?? 'Yıldızlı alanları doldur. Kaydetmeden önce tutarları ve tarihleri kontrol et.'}
          >
          {visibleFields.map((field) => {
            const fieldError = formErrors[field.name]
            const hintText = field.hint?.(formValues, fieldContext) ?? null
            const id = formId + '-' + field.name
            const errorId = id + '-error'
            const hintId = id + '-hint'
            const inputProps = {
              id,
              name: field.name,
              disabled: saving,
              'aria-invalid': Boolean(fieldError),
              'aria-describedby': [fieldError && errorId, hintText && hintId].filter(Boolean).join(' ') || undefined,
            }

            const control = (
              <div key={field.name} data-crud-field className={cn('min-w-0 text-sm font-semibold text-ink', field.type === 'textarea' && 'sm:col-span-2')}>
                <label htmlFor={id}>
                  {field.label}
                  {field.required ? <span className="text-destructive"> *</span> : null}
                </label>
                {field.type === 'select' ? (
                  <Select
                    {...inputProps}
                    required={field.required}
                    value={formValues[field.name] ?? ''}
                    onChange={(event) => updateFormValue(field.name, event.target.value)}
                    className="mt-1"
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : field.type === 'textarea' ? (
                  <Textarea
                    {...inputProps}
                    rows={3}
                    value={formValues[field.name] ?? ''}
                    onChange={(event) => updateFormValue(field.name, event.target.value)}
                    className="mt-1"
                  />
                ) : field.type === 'date' ? (
                  <div className="relative mt-1">
                    <Input
                      {...inputProps}
                      type="date"
                      required={field.required}
                      value={formValues[field.name] ?? ''}
                      onClick={(event) => openNativePicker(event.currentTarget)}
                      onFocus={(event) => { if (!fieldError) openNativePicker(event.currentTarget) }}
                      onChange={(event) => updateFormValue(field.name, event.target.value)}
                      className="max-w-full pr-11 [&::-webkit-calendar-picker-indicator]:opacity-0"
                    />
                    <CalendarDays
                      aria-hidden="true"
                      size={18}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                    />
                  </div>
                ) : field.type === 'day' ? (
                  <div className="relative mt-1">
                    <Select
                      {...inputProps}
                      required={field.required}
                      value={formValues[field.name] ?? ''}
                      onChange={(event) => updateFormValue(field.name, event.target.value)}
                      className="appearance-none pr-11"
                    >
                      <option value="">Gün seç</option>
                      {Array.from({ length: 31 }, (_, index) => {
                        const day = String(index + 1)
                        return (
                          <option key={day} value={day}>
                            Her ayın {day}. günü
                          </option>
                        )
                      })}
                    </Select>
                    <CalendarDays
                      aria-hidden="true"
                      size={18}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                    />
                  </div>
                ) : field.type === 'computed' ? (
                  <output id={id} className="mt-1 flex min-h-[2.5rem] items-center rounded-xl border border-dashed border-line-strong bg-page px-3 text-sm font-mono font-semibold tabular-nums text-ink">
                    {(field.formatComputed ?? defaultFormatComputed)(field.compute?.(formValues, fieldContext) ?? null)}
                  </output>
                ) : (
                  <Input
                    {...inputProps}
                    type={field.type === 'money' ? 'text' : field.type}
                    inputMode={field.type === 'money' ? 'decimal' : undefined}
                    required={field.required}
                    min={field.min}
                    step={field.step}
                    value={formValues[field.name] ?? ''}
                    onChange={(event) => updateFormValue(field.name, event.target.value)}
                    className="mt-1"
                  />
                )}
                {fieldError ? <span id={errorId} className="mt-1 block text-xs font-medium text-destructive">{fieldError}</span> : null}
                {hintText ? <span id={hintId} className="mt-1 block wrap-anywhere text-xs text-ink-muted">{hintText}</span> : null}
              </div>
            )
            if (v2 && field.type === 'textarea' && field.name === 'note' && !field.required && !initialValues.note && !fieldError) {
              return <details key={field.name} className="sm:col-span-2">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">
                  {formValues.note ? 'Notu göster veya düzenle' : 'Not ekle'}
                </summary>
                {control}
              </details>
            }
            return control
          })}
          </FormSection>
        </form>
      </SimpleModal>

      {v2 && <ConfirmDialog
        open={modalOpen && reviewing}
        title={editing ? 'Değişiklikleri kontrol et' : 'Yeni kaydı kontrol et'}
        description={editing ? renderTitle(editing) : addLabel}
        cancelLabel="Düzenle"
        confirmLabel="Kaydet"
        onCancel={() => setReviewing(false)}
        onConfirm={() => void handleSubmit()}
      >
        {reviewing && <RecordReview fields={visibleFields} values={formValues} initial={initialValues} editing={Boolean(editing)}/>}
      </ConfirmDialog>}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Kaydı sil"
        description={(deletingRow && deleteDescription?.(deletingRow)) || 'Bu kayıt kalıcı olarak silinecek. İşlemi onaylamadan önce doğru kaydı seçtiğinden emin ol.'}
        confirmLabel="Sil"
        variant="destructive"
        loading={deleting}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => void confirmDelete()}
      >
        {table === "assets" && deleteId && <AssetRecovery key={deleteId} ids={[deleteId]} busy={deleting} setBusy={setDeleting} />}
        {v2 && deletingRow && <div className="v-review">
          <strong>{renderTitle(deletingRow)}</strong>
          <p>{renderSubtitle?.(deletingRow)}</p>
          {renderDetails(deletingRow).slice(0,2).map((line,index)=><p key={index}>{line}</p>)}
        </div>}
        {deleteError && <Alert variant="destructive">{deleteError}</Alert>}
      </ConfirmDialog>

    </section>
  )
}

/**
 * Kart satırının "…" menüsü. Tek kaynak: hem `renderCard` yolu hem varsayılan kart
 * aynı bileşeni kullanır.
 *
 * A11y: `aria-haspopup="menu"` + `role="menu"`/`menuitem`, Escape ile kapanma ve
 * ok tuşlarıyla gezinme. Eskiden menü yalnız dışa tıklanınca kapanıyordu ve
 * klavyeyle öğeler arasında dolaşmak mümkün değildi (denetim 2026-08-12 §6).
 */
/** Satır taşma menüsü (⋮): klavye gezinme + Escape + dış tıklama kapatma.
 *  CrudPage dışındaki liste panelleri de kullanır (örn. son kart hareketleri). */
export function RowMenu({
  label,
  open,
  onToggle,
  onClose,
  children,
}: {
  label: string
  open: boolean
  onToggle: () => void
  onClose: () => void
  children: ReactNode
}) {
  const menuRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    if (!open) return
    const menu = menuRef.current
    if (!menu) return
    const trigger = menu.parentElement?.querySelector<HTMLElement>('button[aria-haspopup="menu"]')

    // Çağıranın `renderMenuActions` ile eklediği öğeler `role="menuitem"` taşımayabilir;
    // gezinme yine de onları kapsasın diye seçici etkileşimli öğelere bakar.
    const items = () => Array.from(menu.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'))
    items()[0]?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        closeRef.current()
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return

      const list = items()
      if (list.length === 0) return
      event.preventDefault()
      const index = list.indexOf(document.activeElement as HTMLElement)
      const next =
        event.key === 'Home' ? 0
        : event.key === 'End' ? list.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % list.length
        : (index - 1 + list.length) % list.length
      list[next]?.focus()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (trigger?.isConnected && (document.activeElement === document.body || menu.contains(document.activeElement))) trigger.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="tap-target grid size-10 place-items-center rounded-lg border border-line-strong bg-page text-ink-muted transition hover:bg-black/[.03] dark:hover:bg-white/[.04] hover:text-ink"
      >
        <MoreVertical size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-10 mt-1 w-44 rounded-lg border border-line-strong bg-raised py-1 shadow-[var(--shadow-card)]"
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}

function toFormValues(values: Record<string, string | number>) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)]))
}

function defaultFormatComputed(value: number | null) {
  return value === null ? '—' : String(value)
}

function isFieldVisible(field: FormField, values: Record<string, string>) {
  if (!field.visibleWhen) return true
  if (typeof field.visibleWhen === 'function') return field.visibleWhen(values)

  const currentValue = values[field.visibleWhen.field]
  return Array.isArray(field.visibleWhen.value)
    ? field.visibleWhen.value.includes(currentValue)
    : currentValue === field.visibleWhen.value
}

function validateFields(fields: FormField[], formData: FormData) {
  const errors: FormErrors = {}

  for (const field of fields) {
    const rawValue = String(formData.get(field.name) ?? '').trim()
    if (field.required && !rawValue) {
      errors[field.name] = 'Bu alan zorunlu.'
      continue
    }

    if (field.type === 'money' && rawValue) {
      const amount = parseNumberStrict(rawValue)
      if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(toKurus(amount)) || roundTL(amount) !== amount) {
        errors[field.name] = 'Negatif olmayan bir TL tutarı gir. Kuruş için en fazla iki basamak kullan.'
      }
    }

    if (field.type === 'number' && rawValue) {
      const value = Number(rawValue)
      if (!Number.isFinite(value)) {
        errors[field.name] = 'Geçerli bir sayı gir.'
        continue
      }

      if (field.min !== undefined && value < Number(field.min)) {
        errors[field.name] = `En az ${field.min} olmalı.`
      }
    }
  }

  return errors
}

function groupRows<T>(rows: T[], groupBy?: (row: T) => string) {
  if (!groupBy) return [{ group: 'all', items: rows }]

  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const group = groupBy(row)
    groups.set(group, [...(groups.get(group) ?? []), row])
  }

  return Array.from(groups, ([group, items]) => ({ group, items }))
}

function splitDetail(detail: string) {
  const separatorIndex = detail.indexOf(':')
  if (separatorIndex <= 0) return null

  return {
    label: detail.slice(0, separatorIndex).trim(),
    value: detail.slice(separatorIndex + 1).trim(),
  }
}
