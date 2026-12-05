import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Send, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAiChatMessages, useClearAiChat, useSendAiChatMessage } from '../app/useAiChat'
import { useCars } from '../app/useCars'
import { useFinanceSnapshot } from '../app/useFinanceSnapshot'
import { useAuth } from '../auth/useAuth'
import { fetchNetWorthSnapshots, fetchSavingsGoalSnapshots } from '../data/repositories/analysisRepo'
import { fetchContextExpenses, fetchExpenseContexts } from '../data/repositories/expenseContextsRepo'
import { fetchWishlistItems } from '../data/repositories/wishlistRepo'
import { useMarketRates } from '../hooks/useMarketRates'
import { readSafeToSpendBuffer, useKasaBuckets } from '../hooks/useSafeToSpend'
import type { Result } from '../data/result'
import { Button } from '../components/ui/button'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { QueryError } from '../components/ui/query-error'
import { Card, CardContent } from '../components/ui/card'
import type { AiChatMessage } from '../types/database'
import { buildAiFinanceContext } from '../utils/aiContext'
import { formatDate } from '../utils/date'

/**
 * AI asistan (/analiz/asistan): kullanıcının güncel finansal özetiyle Gemini'ye
 * soru sorduğu tek sürekli sohbet akışı. Yanıtlar düz metin olarak gösterilir.
 */

const SUGGESTIONS = [
  'Bu ayı değerlendir',
  'En çok nereye harcıyorum?',
  'Önümüzdeki ay beni ne bekliyor?',
  'Taksitlerim ne zaman bitiyor?',
]

/** Best-effort ek veri: düşen sorgu bölümünü düşürür, sohbeti asla kilitlemez. */
function dataOrNull<T>(result: PromiseSettledResult<Result<T | null>>): T | null {
  if (result.status !== 'fulfilled' || !result.value.ok) return null
  return result.value.data
}

/**
 * Bağlamın snapshot dışı kaynakları tek sorguda (5 paralel istek): gider
 * bağlamları, alsam-mı listesi, net değer + hedef fotoğrafları. Kur ve kasa
 * kovaları kendi hook'larından gelir (başka ekranlarla paylaşılan cache).
 */
function useAssistantExtras() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['ai-assistant-extras', user?.id],
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const [contexts, contextExpenses, wishlist, netWorth, goalSnapshots] = await Promise.allSettled([
        fetchExpenseContexts(),
        fetchContextExpenses(),
        fetchWishlistItems(),
        fetchNetWorthSnapshots(),
        fetchSavingsGoalSnapshots(),
      ])
      return {
        expenseContexts: dataOrNull(contexts),
        contextExpenses: dataOrNull(contextExpenses),
        wishlistItems: dataOrNull(wishlist),
        netWorthSnapshots: dataOrNull(netWorth),
        goalSnapshots: dataOrNull(goalSnapshots),
      }
    },
  })
}

/**
 * Edge fonksiyonu yapılandırma hatasını ham env adıyla döner ("GEMINI_API_KEY
 * tanımlı değil"); kullanıcıya anlaşılır cümle (UX turu B25).
 */
function friendlyAssistantError(message: string): string {
  if (/GEMINI_API_KEY/i.test(message)) return 'Asistan bu ortamda kullanılamıyor.'
  if (/failed to fetch|networkerror|network error/i.test(message)) return 'Asistana ulaşılamadı. Bağlantını kontrol edip tekrar dene.'
  return message
}

/** Bugünkü mesajda yalnız saat, eski mesajda gün ve saat. */
function chatStamp(createdAt: string, now = new Date()) {
  const date = new Date(createdAt)
  const time = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === now.toDateString() ? time : `${formatDate(createdAt.slice(0, 10))} ${time}`
}

function MessageBlock({ message }: { message: AiChatMessage }) {
  const isUser = message.role === 'user'
  return (
    <article className={`min-w-0 space-y-2 rounded-xl p-3 sm:p-4 ${isUser ? 'bg-primary/8 sm:ml-8' : 'bg-page sm:mr-8'}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`serit-eyebrow ${isUser ? '' : 'text-primary'}`}>{isUser ? 'Sen' : 'Asistan'}</span>
        <span className="shrink-0 text-xs tabular-nums text-ink-faint">{chatStamp(message.created_at)}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere] text-ink">{message.content}</p>
    </article>
  )
}

export function AssistantPage() {
  const snapshotQuery = useFinanceSnapshot()
  const messagesQuery = useAiChatMessages()
  // Bağlam zenginleştiricileri (aiContext): hepsi opsiyoneldir, yüklenmemiş
  // olan yalnız kendi bölümünü düşürür — gönderim hiçbirini beklemez.
  const { snapshot: ratesSnapshot } = useMarketRates()
  const bucketsQuery = useKasaBuckets()
  const carsQuery = useCars()
  const extrasQuery = useAssistantExtras()
  // Güvenlik tamponu cihaz tercihidir (Dashboard'daki kahraman rakamla aynı kaynak).
  const [safeToSpendBuffer] = useState(readSafeToSpendBuffer)
  const send = useSendAiChatMessage()
  const clear = useClearAiChat()

  const [input, setInput] = useState('')
  // Akış sırasında büyüyen yanıt; tamamlanınca DB'ye yazılır ve sıfırlanır.
  // Kopan akışın kısmi metni KAYDEDİLMEZ — "Tekrar dene" sözleşmesi bozulmaz.
  const [streamingText, setStreamingText] = useState('')
  // Gönderim düşerse metin burada tutulur: insert bile başarısızsa retry aynı
  // metinle, insert olduysa metinsiz (çift mesaj olmasın) yeniden dener.
  const [failedText, setFailedText] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const transcriptRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const followLatest = useRef(true)
  // Mobil klavyede Enter satır eklemeli (gönderme butonla); fiziksel klavyede Enter gönderir.
  const [coarsePointer] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches),
  )

  const messages = messagesQuery.data ?? []
  const context = useMemo(
    () =>
      snapshotQuery.data
        ? buildAiFinanceContext(snapshotQuery.data, {
            ratesSnapshot,
            kasaBuckets: bucketsQuery.data ?? null,
            safeToSpendBuffer,
            carSummaries: carsQuery.data?.summaries ?? null,
            expenseContexts: extrasQuery.data?.expenseContexts ?? null,
            contextExpenses: extrasQuery.data?.contextExpenses ?? null,
            wishlistItems: extrasQuery.data?.wishlistItems ?? null,
            netWorthSnapshots: extrasQuery.data?.netWorthSnapshots ?? null,
            goalSnapshots: extrasQuery.data?.goalSnapshots ?? null,
          })
        : '',
    [snapshotQuery.data, ratesSnapshot, bucketsQuery.data, safeToSpendBuffer, carsQuery.data, extrasQuery.data],
  )
  const canSend = Boolean(snapshotQuery.data) && !send.isPending && !clear.isPending

  useEffect(() => {
    const transcript = transcriptRef.current
    if (transcript && followLatest.current) transcript.scrollTop = transcript.scrollHeight
  }, [messages.length, send.isPending, streamingText])

  function handleSend(text: string) {
    const trimmed = text.trim()
    if (!trimmed || !canSend) return
    followLatest.current = true
    setInput('')
    send.mutate(
      { text: trimmed, history: messages, context, onChunk: setStreamingText },
      {
        onSuccess: () => setFailedText(null),
        onError: () => setFailedText(trimmed),
        onSettled: () => setStreamingText(''),
      },
    )
  }

  function handleRetry() {
    if (!canSend) return
    followLatest.current = true
    const lastRole = messages[messages.length - 1]?.role
    if (lastRole === 'user') {
      // Kullanıcı mesajı DB'ye yazılmış: insert atlanır, yalnız yanıt istenir.
      send.mutate(
        { history: messages, context, onChunk: setStreamingText },
        { onSuccess: () => setFailedText(null), onSettled: () => setStreamingText('') },
      )
    } else if (failedText) {
      send.mutate(
        { text: failedText, history: messages, context, onChunk: setStreamingText },
        { onSuccess: () => setFailedText(null), onSettled: () => setStreamingText('') },
      )
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !coarsePointer) {
      event.preventDefault()
      handleSend(input)
    }
  }

  const textareaRows = Math.min(5, Math.max(1, input.split('\n').length))
  const showEmptyState = messagesQuery.isSuccess && messages.length === 0 && !send.isPending

  return (
    <div className="space-y-4">

      {snapshotQuery.isError ? (
        <QueryError
          title="Finansal özet yüklenemedi"
          message="Asistan verilerine ulaşılamadı; soru gönderme kapalı."
          onRetry={() => snapshotQuery.refetch()}
          retrying={snapshotQuery.isRefetching}
        />
      ) : null}

      {messagesQuery.isError ? (
        <QueryError
          title="Sohbet geçmişi yüklenemedi"
          onRetry={() => messagesQuery.refetch()}
          retrying={messagesQuery.isRefetching}
        />
      ) : null}

      {clear.isError ? <QueryError title="Sohbet geçmişi temizlenemedi" message={clear.error.message} /> : null}

      <Card>
        <CardContent className="space-y-4">
          {messagesQuery.isPending ? (
            <p role="status" className="py-6 text-sm text-ink-muted">Sohbet yükleniyor…</p>
          ) : null}

          {showEmptyState ? (
            <div className="rounded-xl border border-line bg-page p-4 sm:p-5">
              <Sparkles className="mb-3 text-primary" size={22} aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-ink">Finansın hakkında soru sor</h2>
              <p className="mt-1 text-sm leading-6 text-ink-muted">Bir örnek seçip düzenleyebilir veya kendi sorunu yazabilirsin.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Örnek sorular" role="group">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setInput(suggestion)
                      composerRef.current?.focus()
                    }}
                    disabled={!canSend}
                    className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-lg border border-line-strong bg-raised px-3 py-2 text-left text-sm font-medium text-ink transition hover:border-primary/40 hover:text-primary disabled:opacity-40"
                  >
                    <span>{suggestion}</span>
                    <ArrowUpRight size={15} className="shrink-0 text-primary" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.length > 0 || send.isPending ? (
            <section aria-labelledby="conversation-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                <h2 id="conversation-heading" className="font-display text-lg font-bold">Sohbet</h2>
                {messages.length > 0 ? (
                  <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setConfirmClear(true)} disabled={clear.isPending || send.isPending}>
                    <Trash2 aria-hidden="true" />
                    Geçmişi temizle
                  </Button>
                ) : null}
              </div>
              <div
                ref={transcriptRef}
                tabIndex={0}
                role="region"
                aria-label="Sohbet mesajları"
                onScroll={(event) => {
                  const node = event.currentTarget
                  followLatest.current = node.scrollHeight - node.scrollTop - node.clientHeight < 60
                }}
                className="finance-scrollbar max-h-[48dvh] min-w-0 space-y-3 overflow-y-auto overscroll-contain rounded-xl"
              >
                <div role="log" aria-label="Sohbet geçmişi" className="space-y-3">
                  {messages.map((message) => <MessageBlock key={message.id} message={message} />)}
                </div>
                {send.isPending && streamingText ? (
                  <div className="space-y-2 rounded-xl bg-page p-3 sm:mr-8 sm:p-4">
                    <span className="serit-eyebrow text-primary">Asistan</span>
                    <p className="whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere] text-ink">{streamingText}</p>
                  </div>
                ) : null}
                {send.isPending && !streamingText ? (
                  <p role="status" className="px-3 py-2 text-sm text-ink-muted">Asistan yazıyor…</p>
                ) : null}
              </div>
            </section>
          ) : null}

          {send.isError && !send.isPending ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/20 bg-destructive/8 px-3 py-2">
              <p role="alert" className="text-sm text-destructive">{friendlyAssistantError(send.error.message)}</p>
              <Button variant="outline" size="sm" onClick={handleRetry} disabled={!canSend}>Tekrar dene</Button>
            </div>
          ) : null}

          <form
            onSubmit={(event) => {
              event.preventDefault()
              handleSend(input)
            }}
            className="space-y-2"
          >
            <label htmlFor="assistant-message" className="block text-sm font-semibold text-ink">Asistana mesaj</label>
            <p id="assistant-disclosure" className="text-sm leading-5 text-ink-muted">
              Mesajın ve finansal özetin yanıt üretmek için Google Gemini’ye gönderilir.
            </p>
            <div className="flex min-w-0 items-end gap-2">
              <textarea
                id="assistant-message"
                ref={composerRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={textareaRows}
                maxLength={2000}
                placeholder={snapshotQuery.isError ? 'Finansal özeti yeniden yükle' : snapshotQuery.data ? 'Sorunu yaz…' : 'Finansal özet yükleniyor…'}
                disabled={!canSend}
                aria-describedby="assistant-disclosure"
                className="min-h-11 w-full min-w-0 resize-none rounded-lg border border-line-strong bg-page px-3 py-2.5 text-base leading-5 text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              />
              <Button type="submit" className="min-h-11" disabled={!canSend || !input.trim()} aria-label="Gönder">
                <Send aria-hidden="true" />
                <span className="hidden sm:inline">Gönder</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        title="Sohbet geçmişi silinsin mi?"
        description="Tüm konuşma kalıcı olarak silinir; finansal verilerine dokunulmaz."
        confirmLabel="Geçmişi sil"
        variant="destructive"
        loading={clear.isPending || send.isPending}
        onConfirm={() =>
          !send.isPending && clear.mutate(undefined, {
            onSettled: () => setConfirmClear(false),
          })
        }
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )
}
