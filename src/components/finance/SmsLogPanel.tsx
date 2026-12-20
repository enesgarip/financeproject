import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/useAuth'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { smsHealth, smsGuidance, smsWindow } from '../../utils/automationHealth'
import { Link } from 'react-router'
import { groupSmsLogs } from '../../utils/smsLogGroups'
import { CheckCircle2, ChevronDown, MessageSquareText, XCircle } from 'lucide-react'
import { useState } from 'react'
import { fetchSmsLog } from '../../data/repositories/smsLogRepo'
import type { SmsLog } from '../../types/database'
import { isMissingSupabaseCapabilityError, missingSupabaseCapabilityMessage } from '../../utils/supabaseErrors'
import { Alert } from '../ui/alert'
import { Card as SurfaceCard, CardContent, CardHeader, CardTitle } from '../ui/card'

const TYPE_LABEL: Record<SmsLog['sms_type'], string> = {
  card_expense: 'Kart harcaması',
  account_movement: 'Hesap hareketi',
  unrecognized: 'Tanınamadı',
}

function formatLogDate(value: string) {
  return new Date(value).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** SMS otomasyonunun (parse-sms edge function) son işleme sonuçlarını gösterir. */
export function SmsLogPanel({ expanded = false, selected }: { expanded?: boolean; selected?: string | null }) {
  const [open, setOpen] = useState(expanded)
  const [issuesOnly, setIssuesOnly] = useState(false)
  const { hidden } = useBalancePrivacy()
  const { user } = useAuth()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['sms-history', user?.id, selected], enabled: open && !!user, gcTime: 0, retry: 1,
    queryFn: async () => {
      const result = await fetchSmsLog(smsWindow, selected)
      if (!result.ok) throw new Error(isMissingSupabaseCapabilityError(result.error)
        ? missingSupabaseCapabilityMessage('SMS geçmişi altyapısı', result.error) : result.error.message)
      if (!selected) client.setQueryData(['sms-outcomes', user?.id], result.data.map(({created_at,status,sms_type}) =>
        ({created_at,status,sms_type})))
      return result.data
    },
  })
  const logs = query.data ?? []
  const health = smsHealth(logs, query.dataUpdatedAt)
  const groups = groupSmsLogs(logs).filter(({log}) => !issuesOnly || log.status === 'error')
  const errorCount = health.errors
  const error = query.error?.message

  return (
    <SurfaceCard variant="elevated" className="overflow-hidden">
      <CardHeader className="pb-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
        >
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquareText size={20} className="text-primary" />
            SMS otomasyonu geçmişi
            {errorCount > 0 ? (
              <span className="rounded-full bg-destructive/12 px-2 py-0.5 text-xs font-semibold text-destructive">
                {errorCount} hata
              </span>
            ) : null}
          </CardTitle>
          <ChevronDown
            size={18}
            className={`text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <p className="text-sm text-ink-muted">{selected ? 'İşlem takibinden seçilen kayıt' : 'Son 50 bildirimin işlenme durumu'}</p>
      </CardHeader>

      {open ? (
        <CardContent className="space-y-2">
          {error ? <Alert variant="destructive">{error}</Alert> : null}

          <div className="flex flex-wrap gap-3 text-xs font-semibold text-primary">
            <button type="button" disabled={query.isFetching} className="min-h-11" onClick={() => void query.refetch()}>
              {query.isFetching ? 'Kontrol ediliyor…' : 'Kayıtları yenile'}
            </button>
            {!selected && (errorCount > 0 || issuesOnly) && <button type="button" aria-pressed={issuesOnly} className="min-h-11"
              onClick={() => setIssuesOnly(!issuesOnly)}>{issuesOnly ? 'Tümünü göster' : 'Sadece hatalar'}</button>}
          </div>
          {selected && <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary" to="/veri-sagligi/islemler#otomasyon">Tüm SMS geçmişini aç</Link>}
          {!selected && health.last && <p className="text-xs text-ink-muted">
            Son kayıt {formatLogDate(health.last.created_at)} · {health.lastSuccess
              ? 'Son başarı ' + formatLogDate(health.lastSuccess.created_at) : 'Bu listede başarılı kayıt yok'}
          </p>}
          {health.quiet && <p className="text-xs text-warning">{health.title}. {health.note}</p>}
          {issuesOnly && !errorCount && <p className="text-xs">Bu listede hata yok.</p>}
          {!error && query.isPending ? <p className="text-xs text-ink-muted">Yükleniyor...</p> : null}

          {!error && !query.isPending && logs.length === 0 ? (
            <p className="text-xs text-ink-muted">{selected ? 'Seçili kayıt bulunamadı.' : 'Henüz işlenmiş bir SMS yok.'}</p>
          ) : null}

          {groups.some(({ log, count }) => count > 1 && log.sms_type === "card_expense" && log.status === "success") ? (
            <Link to="/veri-sagligi" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
              Kart harcamalarında olası tekrarları incele
            </Link>
          ) : null}
          {groups.map(({ log, count }) => (
            <div
              key={log.id}
              className="flex items-start gap-2.5 rounded-xl border border-line-strong bg-page p-2.5"
            >
              {log.status === 'success' ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
              ) : (
                <XCircle size={16} className="mt-0.5 shrink-0 text-destructive" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">{TYPE_LABEL[log.sms_type]}</span>
                  <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                    {formatLogDate(log.created_at)}
                  </span>
                </div>
                <p className="break-words text-xs text-ink-muted">
                  {hidden ? '••••' : log.summary ?? (log.status === 'error' ? log.error_message : '—')}
                </p>
                {count > 1 ? (
                  <p className="text-xs font-semibold text-ink">Benzer bildirim sayısı {count}. Bu sayı tahsilat sayısını göstermez.</p>
                ) : null}
                {log.status === 'error' && <p className="mt-1 text-xs font-semibold text-ink">{smsGuidance(log)}</p>}
                {!hidden && log.status === 'error' && log.summary && log.error_message ? (
                  <p className="text-xs text-destructive">{log.error_message}</p>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      ) : null}
    </SurfaceCard>
  )
}
