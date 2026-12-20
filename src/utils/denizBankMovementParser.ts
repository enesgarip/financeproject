/**
 * DenizBank GÜNCEL HAREKET (henüz ekstreye girmemiş işlemler) metnini ayrıştırır
 * ve mevcut kayıtlarla mutabakat yapar. Ekstre parser'ından farkı: hareketler
 * "pending" (bekleyen/bloke) veya "posted" (kesinleşmiş) durumda olabilir; bu
 * modül banka durumunu uygulama durumuna (provision/posted) eşler.
 *
 * Yalnız ayrıştırma + eşleştirme; yazma cardsRepo/CurrentMovementImportModal'da.
 */
import { suggestExpenseCategory, type CategoryMemory } from './categories'
import { addMonths, dateInputValue } from './date'
import {
  amountsMatchForImport,
  LOOSE_DATE_MATCH_WINDOW_DAYS,
  selectImportMatchIndex,
  type ImportMatchCandidate,
} from './importMatch'
import { diffTL, roundTL } from './money'
import { normalizeSearchText } from './searchText'
import { paymentMatchesExpense, type PaymentMatchRule } from './paymentMatching'

export type DenizBankMovementBankStatus = 'pending' | 'posted'
export type DenizBankMovementAppStatus = 'provision' | 'posted'

export type ParsedDenizBankMovement = {
  bankStatus: DenizBankMovementBankStatus
  appStatus: DenizBankMovementAppStatus
  date: string
  description: string
  detail: string
  cardNo: string
  cardLastFour: string
  cardType: string
  amount: number
  bonus: number
  category: string
  isInstallment: boolean
  installmentNo: number
  installmentCount: number
  rawLine: string
}

export type ParsedDenizBankPayment = {
  bankStatus: DenizBankMovementBankStatus
  date: string
  description: string
  detail: string
  cardNo: string
  cardLastFour: string
  cardType: string
  amount: number
  bonus: number
  rawLine: string
}

export type ParsedDenizBankMovementFile = {
  movements: ParsedDenizBankMovement[]
  payments: ParsedDenizBankPayment[]
  /**
   * İade / ters kayıt satırları (banka EKSİ tutar basar). Harcama DEĞİLDİR:
   * `movements` içine girerse borcu artıran bir gider olarak içe aktarılır.
   * Ekstre parser'ındaki `adjustments` (credit) yaklaşımının hareket karşılığı.
   * `amount` mutlak değerdir; işareti bu listede olmak taşır.
   */
  refunds: ParsedDenizBankMovement[]
  ignoredRows: string[]
}

export type MovementMatchResult = {
  matched: ParsedDenizBankMovement[]
  unmatched: ParsedDenizBankMovement[]
  matches: DenizBankMovementMatch[]
  appOnly: MovementExpenseMatchRow[]
  /** App'teki tutar ile banka hareketindeki tutar arasındaki toplam fark (app − banka). */
  matchDriftTL: number
}

export type DenizBankMovementMatch = {
  movement: ParsedDenizBankMovement
  expense: MovementExpenseMatchRow
}

export type MovementExpenseMatchRow = {
  source_event_id?: string | null
  id?: string
  spent_at: string
  amount: number
  status: string
  description?: string | null
  note?: string | null
}

export type MovementInstallmentMatchRow = {
  id: string
  due_month: string
  amount: number
  status: string
  description: string
  installment_no: number
  installment_count: number
}

export type DenizBankInstallmentMatch = {
  movement: ParsedDenizBankMovement
  installment: MovementInstallmentMatchRow
}

export type MovementPaymentMatchRow = PaymentMatchRule & {
  id: string
  title: string
  amount: number
  amount_status: string
  due_date: string
  status: string
  payment_method: string
  auto_source_card_id: string | null
}

export type MovementPaymentMatchResult = {
  matched: ParsedDenizBankMovement[]
  unmatched: ParsedDenizBankMovement[]
  matches: DenizBankMovementPaymentMatch[]
}

export type DenizBankMovementPaymentMatch = {
  movement: ParsedDenizBankMovement
  payment: MovementPaymentMatchRow
}

const PAYMENT_DATE_MATCH_WINDOW_DAYS = 7
const AMOUNT_MATCH_TOLERANCE_TL = 5
/**
 * Taksit vadesi eşleşmesinde tolerans. Türetme `orijinal tarih + (sıra − 1) ay`
 * olduğu için ay sonu kayması vadeyi birkaç gün oynatabilir (31 Oca + 1 ay =
 * 28 Şub → 3 gün). Pencere dar tutulur: taksit numarası ve tutar zaten tam
 * eşleştiğinden bu kadarı yanlış planı içeri almaz.
 */
const INSTALLMENT_DATE_MATCH_WINDOW_DAYS = 5

// SIRA ÖNEMLİ: `splitDescriptionAndDetail` ilk eşleşeni alır, bu yüzden uzun
// varyant kısa olanından ÖNCE gelmeli ("Talimatlı Taksitli Satış" aksi halde
// "Taksitli Satış"a düşer ve açıklamada sarkan "Talimatlı" kalır).
// Listede olmayan detay açıklamaya sızar (satır yine içe aktarılır, sadece
// açıklama kirlenir) — yeni bir detay etiketi görürsen buraya ekle.
const KNOWN_DETAILS = [
  'Otomatik Kredi Kartı Fatura Ödemesi',
  'OGS-HGS Yükleme İşlemi',
  'Talimatlı Taksitli Satış',
  'Taksitli Satış',
  'Peşin Satış',
  'Hesaptan Ödeme',
]

const CARD_NO_PATTERN = String.raw`\d{4}\s+(?:\d{2}\*\*|\d{4})\s+(?:\*{4}|\d{4})\s+\d{4}`
// Kart No + Kart Tipi kolonları OPSİYONELDİR: DenizBank bu iki kolonu yalnız
// karta bağlı ek/sanal kart varsa basar. Tek kartlı üründe (ör. Gold) başlık
// "… İşlem Detayı İşlem Tutarı Bonus" olur ve satırda kart hiç geçmez — kolon
// zorunlu tutulursa TÜM satırlar ignoredRows'a düşer, yani ekran boş gelir.
// Lazy `(.+?)` kolon varken yine kart grubunu tercih eder (grup önce denenir),
// bu yüzden çok kartlı PDF'lerde davranış değişmez.
const CARD_COLUMNS_PATTERN = String.raw`(?:\s+(${CARD_NO_PATTERN})\s+(Asıl Kart|Sanal|Sanal Kart|Ek Kart))?`
// Tutar/bonus kolonları İŞARETLİ olabilir: iade/ters kayıtta banka "-1.234,56"
// (ya da sonda işaretle "1.234,56-") basar. İşaret deseni desteklenmezse satır
// ROW_PATTERN'e uymaz → ignoredRows'a düşer; banka iadeyi pozitif basarsa daha
// kötüsü olur ve harcama sayılır. Bu yüzden işaret AÇIKÇA yakalanır.
const SIGNED_AMOUNT_PATTERN = String.raw`[-+]?[\d.]+,\d{2}[-+]?`
const ROW_PATTERN = new RegExp(
  String.raw`^(Bekleyen İşlem|Dönem İçi)\s+(\d{2}\.\d{2}\.\d{4})\s+(.+?)${CARD_COLUMNS_PATTERN}\s+(${SIGNED_AMOUNT_PATTERN})\s+TL\s+(${SIGNED_AMOUNT_PATTERN})\s+TL\s*$`,
  'u',
)

/**
 * Ekstre modalına yanlışlıkla yüklenen DenizBank güncel-hareket çıktısını
 * Gemini fallback'ine göndermeden tanır. Gerçek ekstrede aynı işlem kolonları
 * bulunabilse de hesap kesim / dönem borcu alanları vardır; onları özellikle
 * dışarıda bırakırız.
 */
export function isDenizBankMovementPdf(text: string): boolean {
  const hasDenizBankSignature =
    /DenizBank İnternet Bankacılığı/i.test(text) ||
    /acikdeniz\.denizbank\.com\/creditcarddetails/i.test(text)
  const hasMovementTable =
    /İşlem Tarihi/i.test(text) &&
    /İşlem Tutarı/i.test(text) &&
    /Bonus/i.test(text)
  const hasStatementSummary = /Hesap Kesim Tarihi|Dönem Borcu/i.test(text)

  return hasDenizBankSignature && hasMovementTable && !hasStatementSummary
}

function parseAmountTL(value: string): number {
  const normalized = value.replace(/\./g, '').replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? roundTL(parsed) : 0
}

/** Önde ya da sonda işaret taşıyan tutarı işaretli sayıya çevirir. */
function parseSignedAmountTL(value: string): number {
  const negative = value.startsWith('-') || value.endsWith('-')
  const magnitude = parseAmountTL(value.replace(/^[-+]/, '').replace(/[-+]$/, ''))
  return negative ? -magnitude : magnitude
}

function parseDate(value: string): string {
  const [day, month, year] = value.split('.')
  return `${year}-${month}-${day}`
}

function cleanDescription(value: string): string {
  return value
    .replace(/\s+[\p{L}.]+\s+(TR|TUR|GBR|IRL|NLD|USA|EUR)\s*$/iu, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function splitDescriptionAndDetail(value: string) {
  for (const detail of KNOWN_DETAILS) {
    const index = value.lastIndexOf(detail)
    if (index > 0) {
      return {
        description: cleanDescription(value.slice(0, index)),
        detail,
      }
    }
    if (index === 0) {
      return { description: detail, detail }
    }
  }

  return { description: cleanDescription(value), detail: '' }
}

function movementStatus(value: string): {
  bankStatus: DenizBankMovementBankStatus
  appStatus: DenizBankMovementAppStatus
} {
  return value === 'Bekleyen İşlem'
    ? { bankStatus: 'pending', appStatus: 'provision' }
    : { bankStatus: 'posted', appStatus: 'posted' }
}

function isPaymentRow(description: string, detail: string): boolean {
  return normalizeSearchText(`${description} ${detail}`).includes('hesaptan ödeme')
}

function isInstallmentRow(description: string, detail: string): boolean {
  return normalizeSearchText(`${description} ${detail}`).includes('taksit')
}

function parseInstallmentInfo(description: string, detail: string): { no: number; count: number } {
  const combined = `${description} ${detail}`
  // "2/6 taksit" formatı (ekstre)
  const slashMatch = combined.match(/(\d+)\s*\/\s*(\d+)\s*taksit/i)
  if (slashMatch) return { no: Math.max(1, Number(slashMatch[1])), count: Math.max(1, Number(slashMatch[2])) }
  // "Peş. Taksit 2.Tk" formatı (güncel hareket PDF) — toplam taksit sayısı PDF'te yok
  const tkMatch = combined.match(/taksit\s+(\d+)\.?\s*tk/i)
  if (tkMatch) return { no: Math.max(1, Number(tkMatch[1])), count: 0 }
  return { no: 1, count: 1 }
}

function cardLastFour(cardNo: string): string {
  return cardNo.replace(/\s/g, '').slice(-4)
}

function descriptionMatchKey(value: string) {
  return normalizeSearchText(cleanDescription(value))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function descriptionsCompatible(left: string, right: string | null | undefined) {
  const leftKey = descriptionMatchKey(left)
  const rightKey = descriptionMatchKey(right ?? '')
  if (!leftKey || !rightKey) return true
  if (leftKey.includes(rightKey) || rightKey.includes(leftKey)) return true

  const leftTokens = new Set(leftKey.split(' ').filter((token) => token.length >= 3))
  const rightTokens = rightKey.split(' ').filter((token) => token.length >= 3)
  const common = rightTokens.filter((token) => leftTokens.has(token)).length
  return rightTokens.length > 0 && common >= Math.min(2, rightTokens.length)
}

function isoDayNumber(value: string): number | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [, year, month, day] = match
  return Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86_400_000
}

function dateDistanceDays(left: string, right: string): number | null {
  const leftDay = isoDayNumber(left)
  const rightDay = isoDayNumber(right)
  if (leftDay == null || rightDay == null) return null
  return Math.abs(leftDay - rightDay)
}

function paymentDueDateFromExpenseNote(note: string | null | undefined): string | null {
  const match = note?.match(/Vade:\s*(\d{4}-\d{2}-\d{2})/i)
  return match?.[1] ?? null
}

function expenseDateDistance(expense: MovementExpenseMatchRow, movementDate: string): number | null {
  const spentDistance = dateDistanceDays(expense.spent_at, movementDate)
  const paymentDueDate = paymentDueDateFromExpenseNote(expense.note)
  const dueDistance = paymentDueDate ? dateDistanceDays(paymentDueDate, movementDate) : null

  if (spentDistance == null) return dueDistance
  if (dueDistance == null) return spentDistance
  return Math.min(spentDistance, dueDistance)
}

export function parseDenizBankMovementPdf(text: string, memory?: CategoryMemory): ParsedDenizBankMovementFile {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  const movements: ParsedDenizBankMovement[] = []
  const payments: ParsedDenizBankPayment[] = []
  const refunds: ParsedDenizBankMovement[] = []
  const ignoredRows: string[] = []

  for (const line of lines) {
    if (!line.startsWith('Bekleyen İşlem') && !line.startsWith('Dönem İçi')) continue

    const match = line.match(ROW_PATTERN)
    if (!match) {
      ignoredRows.push(line)
      continue
    }

    // cardNo/cardType opsiyonel grup: tek kartlı PDF'te undefined gelir.
    const [, rawType, rawDate, descriptionAndDetail, rawCardNo, rawCardType, rawAmount, rawBonus] = match
    const cardNo = rawCardNo ?? ''
    const cardType = rawCardType ?? ''
    const { bankStatus, appStatus } = movementStatus(rawType)
    const { description, detail } = splitDescriptionAndDetail(descriptionAndDetail)
    const signedAmount = parseSignedAmountTL(rawAmount)
    const isRefund = signedAmount < 0
    const amount = Math.abs(signedAmount)
    // Bonus işaretli kalır: iadede bonus da geri alınır (eksi bonus gerçektir).
    const bonus = parseSignedAmountTL(rawBonus)
    const base = {
      bankStatus,
      date: parseDate(rawDate),
      description,
      detail,
      cardNo,
      cardLastFour: cardLastFour(cardNo),
      cardType,
      amount,
      bonus,
      rawLine: line,
    }

    const isInstallment = isInstallmentRow(description, detail)
    const installmentInfo = isInstallment ? parseInstallmentInfo(description, detail) : { no: 1, count: 1 }
    const movement: ParsedDenizBankMovement = {
      ...base,
      appStatus,
      category: suggestExpenseCategory(description, memory) ?? 'Diğer',
      isInstallment,
      installmentNo: installmentInfo.no,
      installmentCount: installmentInfo.count,
    }

    // İade önce elenir: eksi tutarlı satır ne harcama ne de ödeme tahsilatıdır
    // (eksi "Hesaptan Ödeme" = ödemenin ters kaydı, o da içe aktarılmamalı).
    if (isRefund) {
      refunds.push(movement)
      // İçe aktarma ekranı bugün yalnız `ignoredRows`'u gösteriyor; iade satırı
      // sessizce kaybolmasın diye oraya da yazılır ("içe aktarılmadı" uyarısı
      // kullanıcıyı tutar farkına hazırlar). Ayrı liste UI bağlanınca kullanılır.
      ignoredRows.push(line)
      continue
    }

    if (isPaymentRow(description, detail)) {
      payments.push(base)
      continue
    }

    movements.push(movement)
  }

  return { movements, payments, refunds, ignoredRows }
}

export function matchDenizBankMovements(
  bankMovements: ParsedDenizBankMovement[],
  existingExpenses: MovementExpenseMatchRow[],
  periodExpenses?: MovementExpenseMatchRow[],
  sourceEvents?: ReadonlyMap<ParsedDenizBankMovement, string>,
): MovementMatchResult {
  const active = existingExpenses.filter((expense) => expense.status !== 'cancelled')
  const usedIndices = new Set<number>()
  const matched: ParsedDenizBankMovement[] = []
  const unmatched: ParsedDenizBankMovement[] = []
  const matches: DenizBankMovementMatch[] = []

  // Reserve exact document occurrences before any fuzzy match can consume them.
  const reserved = new Map<ParsedDenizBankMovement, number>()
  for (const movement of bankMovements) {
    const event = sourceEvents?.get(movement)
    if (!event) continue
    const index = active.findIndex(row => row.source_event_id === event)
    if (index < 0 || usedIndices.has(index)) continue
    reserved.set(movement,index)
    usedIndices.add(index)
  }
  for (const movement of bankMovements) {
    const exact = reserved.get(movement)
    if (exact !== undefined) {
      matched.push(movement)
      matches.push({movement, expense:active[exact]})
      continue
    }
    const candidates: ImportMatchCandidate[] = []
    for (let index = 0; index < active.length; index++) {
      if (usedIndices.has(index)) continue
      const expense = active[index]
      if (!amountsMatchForImport(expense.amount, movement.amount)) continue

      const distance = expenseDateDistance(expense, movement.date)
      if (distance == null || distance > LOOSE_DATE_MATCH_WINDOW_DAYS) continue
      candidates.push({
        index,
        distance,
        descriptionCompatible: descriptionsCompatible(movement.description, expense.description),
      })
    }

    const foundIndex = selectImportMatchIndex(candidates)

    if (foundIndex == null) {
      unmatched.push(movement)
    } else {
      usedIndices.add(foundIndex)
      matched.push(movement)
      matches.push({ movement, expense: active[foundIndex] })
    }
  }

  const matchedExpenseRefs = new Set(matches.map(({ expense }) => expense))
  const periodActive = (periodExpenses ?? []).filter((expense) => expense.status !== 'cancelled')
  const appOnly = periodActive.filter((expense) => !matchedExpenseRefs.has(expense))

  let matchDriftTL = 0
  for (const m of matches) {
    matchDriftTL += diffTL(m.expense.amount, m.movement.amount)
  }

  return { matched, unmatched, matches, appOnly, matchDriftTL }
}

export function matchDenizBankInstallmentMovements(
  bankMovements: ParsedDenizBankMovement[],
  installments: MovementInstallmentMatchRow[],
): { matches: DenizBankInstallmentMatch[]; unmatched: ParsedDenizBankMovement[] } {
  // `scheduled` satırlar BİLEREK dahildir. Eskiden eleniyorlardı ve bu, çift
  // plan üretiminin kök sebebiydi: bankanın bu ay bastığı taksit, uygulamada
  // tam olarak `scheduled` durumunda bekleyen satırdır. Elenince eşleşme
  // kaçıyor, satır manuel incelemeye düşüyor ve kullanıcı aynı alışveriş için
  // ikinci bir plan kuruyordu (ölçüldü 2026-08-16: 4 çift kayıt bu yoldan).
  const usedIds = new Set<string>()
  const matches: DenizBankInstallmentMatch[] = []
  const unmatched: ParsedDenizBankMovement[] = []

  for (const movement of bankMovements) {
    const currentInstallmentDate = dateInputValue(
      addMonths(new Date(`${movement.date}T00:00:00`), Math.max(0, movement.installmentNo - 1)),
    )
    const candidates = installments.filter((installment) => {
      if (usedIds.has(installment.id)) return false
      if (installment.installment_no !== movement.installmentNo) return false
      if (Math.abs(diffTL(installment.amount, movement.amount)) > AMOUNT_MATCH_TOLERANCE_TL) return false
      // Tam eşitlik yerine dar pencere: ay sonu kayması türetilen vadeyi birkaç
      // gün oynatır (31 Oca + 1 ay = 28 Şub). Taksit NUMARASI ve tutar zaten
      // eşleştiği için pencere yanlış planı içeri almaz.
      const distance = dateDistanceDays(installment.due_month, currentInstallmentDate)
      return distance != null && distance <= INSTALLMENT_DATE_MATCH_WINDOW_DAYS
    })
    const preferred = candidates.find((installment) => descriptionsCompatible(movement.description, installment.description))
    const found = preferred ?? (candidates.length === 1 ? candidates[0] : undefined)

    if (!found) {
      unmatched.push(movement)
      continue
    }

    usedIds.add(found.id)
    matches.push({ movement, installment: found })
  }

  return { matches, unmatched }
}

/** Manuel incelemeye düşen satır için bulunan mevcut plan ipucu. */
export type ExistingInstallmentPlanHint = {
  /** Mevcut planın toplam taksit adedi — kullanıcıya önerilecek sayı. */
  installmentCount: number
  /** Plandaki örnek açıklama (kullanıcı hangi plan olduğunu tanısın). */
  description: string
  /** Plandaki en yüksek taksit numarası — "9 taksitlik plan, 6'ya kadar var". */
  knownInstallmentNo: number
}

/**
 * Manuel incelemeye düşen bir taksit satırı için, AYNI kartta zaten var olan
 * planı arar.
 *
 * Neden: toplam taksit adedi PDF'te YOKTUR, kullanıcı elle girer. Aynı alışveriş
 * farklı aylarda farklı adetle girilirse (bir ay 3, ertesi ay 2) aynı satın alma
 * için iki ayrı plan doğar — 2026-08-16'da üretimde tam olarak bu oldu.
 * Eşleşme kuralından FARKLIDIR: taksit numarası ya da vade tutmasa bile aylık
 * tutar + açıklama uyuyorsa ipucu verir; karar kullanıcıya bırakılır.
 */
export function findExistingInstallmentPlan(
  movement: ParsedDenizBankMovement,
  installments: MovementInstallmentMatchRow[],
): ExistingInstallmentPlanHint | null {
  const related = installments.filter((installment) => (
    installment.installment_count > 1 &&
    Math.abs(diffTL(installment.amount, movement.amount)) <= AMOUNT_MATCH_TOLERANCE_TL &&
    descriptionsCompatible(movement.description, installment.description)
  ))
  if (related.length === 0) return null

  // Aynı satıcı için birden çok adet görünüyorsa (zaten bozuk veri) en YÜKSEK
  // adedi öner: eksik plan kurmak, fazladan plan kurmaktan daha az zararlı.
  let best = related[0]
  for (const installment of related) {
    if (installment.installment_count > best.installment_count) best = installment
  }
  const knownInstallmentNo = related.reduce(
    (highest, installment) => Math.max(highest, installment.installment_no),
    0,
  )

  return {
    installmentCount: best.installment_count,
    description: best.description,
    knownInstallmentNo,
  }
}

export function matchDenizBankMovementPayments(
  bankMovements: ParsedDenizBankMovement[],
  plannedPayments: MovementPaymentMatchRow[],
  cardId: string,
): MovementPaymentMatchResult {
  const active = plannedPayments.filter((payment) => (
    payment.status === 'bekliyor' &&
    (payment.amount > 0 || (payment.payment_method === 'bank_auto' && payment.amount_status === 'estimated')) &&
    (!payment.auto_source_card_id || payment.auto_source_card_id === cardId)
  ))
  const usedIndices = new Set<number>()
  const matched: ParsedDenizBankMovement[] = []
  const unmatched: ParsedDenizBankMovement[] = []
  const matches: DenizBankMovementPaymentMatch[] = []

  for (const movement of bankMovements) {
    const candidates: Array<{
      index: number
      distance: number
      titleCompatible: boolean
      tiedToThisCard: boolean
      relaxedEstimatedAmount: boolean
    }> = []

    for (let index = 0; index < active.length; index++) {
      if (usedIndices.has(index)) continue
      const payment = active[index]
      const sameAmount = payment.match_amount != null
        ? paymentMatchesExpense(payment, movement.description, movement.amount)
        : Math.abs(diffTL(payment.amount, movement.amount)) <= AMOUNT_MATCH_TOLERANCE_TL
      const distance = dateDistanceDays(payment.due_date, movement.date)
      if (distance == null || distance > PAYMENT_DATE_MATCH_WINDOW_DAYS) continue

      const automatic = payment.payment_method === 'bank_auto'
      if (automatic && payment.auto_source_card_id !== cardId) continue
      if (automatic && (!paymentMatchesExpense(payment, movement.description, movement.amount)
        || bankMovements.filter((row) => !row.isInstallment
          && (dateDistanceDays(payment.due_date, row.date) ?? Infinity) <= PAYMENT_DATE_MATCH_WINDOW_DAYS
          && paymentMatchesExpense(payment, row.description, row.amount)).length !== 1)) continue
      const titleCompatible = descriptionsCompatible(movement.description, payment.title)
      const tiedToThisCard = payment.auto_source_card_id === cardId
      // Su/elektrik gibi değişken faturalar tahmini tutarla planlanır; banka
      // hareketindeki gerçek tutar doğal olarak farklıdır. Yalnız karta açıkça
      // bağlı + açıklaması uyumlu tahmini talimatlarda tutar kapısını gevşet.
      const relaxedEstimatedAmount = !sameAmount
        && payment.payment_method === 'bank_auto'
        && payment.amount_status === 'estimated'
        && tiedToThisCard
        && paymentMatchesExpense(payment, movement.description, movement.amount)
      if (!sameAmount && !relaxedEstimatedAmount) continue

      candidates.push({ index, distance, titleCompatible, tiedToThisCard, relaxedEstimatedAmount })
    }

    const exactAmountCandidates = candidates.filter((candidate) => !candidate.relaxedEstimatedAmount)
    // Tutarı gevşetilmiş eşleşme yalnız TEK adayda güvenlidir. Aynı tarih/kartta
    // iki benzer tahmini talimat varsa bankanın hangi planı kapattığını uydurma.
    const automaticAmbiguous = candidates.filter((candidate) => active[candidate.index].payment_method === 'bank_auto').length > 1
    const eligibleCandidates = automaticAmbiguous ? [] : exactAmountCandidates.length > 0
      ? exactAmountCandidates
      : candidates.length === 1
        ? candidates
        : []
    const foundIndex = eligibleCandidates
      .sort((left, right) => (
        Number(right.titleCompatible) - Number(left.titleCompatible) ||
        Number(right.tiedToThisCard) - Number(left.tiedToThisCard) ||
        left.distance - right.distance
      ))[0]?.index

    if (foundIndex == null) {
      unmatched.push(movement)
    } else {
      usedIndices.add(foundIndex)
      matched.push(movement)
      matches.push({ movement, payment: active[foundIndex] })
    }
  }

  return { matched, unmatched, matches }
}
