// SMS parsing — edge function (supabase/functions/parse-sms) ile senkronize.
// Değişiklik yaparsan her iki yeri de güncelle.

import { roundTL } from './money'

// --- Types ------------------------------------------------------------------

export type ParsedCardSms = {
  type: 'card'
  spentAt: string
  lastFour: string
  merchant: string
  amount: number
  /** Yoksa TL; döviz tutarı TL harcama yazıcısına doğrudan verilmez. */
  currency?: 'USD' | 'EUR' | 'GBP'
}

export type ParsedAccountSms = {
  type: 'account'
  occurredAt: string
  accountNumber: string
  counterparty: string
  amount: number
  direction: 'in' | 'out'
  transactionType: string
}

export type ParsedSms = ParsedCardSms | ParsedAccountSms

// --- Helpers ----------------------------------------------------------------

/** SMS metinlerindeki satır sonlarını ve çoklu boşlukları tek boşluğa indirger. */
export function normalizeSmsWhitespace(text: string): string {
  return text.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim()
}

function parseAmount(raw: string): number | null {
  const compact = raw.replace(/\s/g, '')
  const decimalIndex = Math.max(compact.lastIndexOf(','), compact.lastIndexOf('.'))
  const decimalDigits = decimalIndex >= 0 ? compact.length - decimalIndex - 1 : 0
  const normalized = decimalIndex >= 0 && decimalDigits >= 1 && decimalDigits <= 2
    ? `${compact.slice(0, decimalIndex).replace(/[.,]/g, '')}.${compact.slice(decimalIndex + 1)}`
    : compact.replace(/[.,]/g, '')
  const amount = parseFloat(normalized)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return roundTL(amount)
}

function toIsoDate(datePart: string, timePart: string): string {
  const [d, mo, y] = datePart.split('.')
  // Banka SMS'lerindeki saat Türkiye yerel saatidir. Offset verilmezse
  // Postgres/Edge runtime değeri UTC kabul edip aktiviteyi üç saat kaydırır.
  return `${y}-${mo!.padStart(2, '0')}-${d!.padStart(2, '0')}T${timePart}+03:00`
}

// --- Regex'ler --------------------------------------------------------------

const DENIZBANK_CARD_REGEX =
  /(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2}:\d{2})\s+tarihinde\s+(\d{4})\s+ile\s+biten\s+kart[ıi]n[ıi]zla,\s+(.+?)\s+firmas[ıi]ndan,\s+([\d.,]+)\s+(TL|TRY|USD|EUR|GBP)\s+[iİ][şs]lem/i

const YAPIKREDI_CARD_REGEX =
  /(\d{4})\s+ile\s+biten\s+.+?\s+kart[ıi]n[ıi]zla\s+(\d{2}\.\d{2}\.\d{4})\s+saat\s+(\d{2}:\d{2})['’][dt][ae],\s*(.+?)\s+[iİ][şs]\s+yerinden\s+([\d.,]+)\s+TL\s+[iİ][şs]lem/i

const DENIZBANK_ACCOUNT_REGEX =
  /(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)['’][dt][ae]\s+(.+?)\s+(?:al[ıi]c[ıi]s[ıi]na|g[öo]ndericisinden)\s+([\d-]+)\s+numaral[ıi]\s+hesab[ıi]n[ıi]z(dan|a)\s+([\d.,]+)\s+TL\s+tutar[ıi]nda\s+(\w+)\s+[iİ][şs]lemi/i

const DENIZBANK_MASKED_CARD_REGEX =
  /\d{6}\*+(\d{4})\s+kart[ıi]n[ıi]zla\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{2}:\d{2}:\d{2})\s+tarihinde\s+(.+?)\s+[iİ][şs]yerinden\s+yap[ıi]lan\s+([\d.,]+)\s+TRY\s+tutar[ıi]ndaki\s+[iİ][şs]lem/i

const DENIZBANK_CARD_TRANSACTION_REGEX =
  /(\d{4})\s+ile\s+biten\s+kart[ıi]n[ıi]zla,?\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{2}:\d{2}:\d{2})\s+tarihinde,?\s*([\d.,]+)\s+TL\s+tutar[ıi]nda,?\s*(.+?)\s+kurumuna\s+ait\s+otomatik\s+[öo]deme\s+talimat[ıi]n[ıi]z\s+ger[çc]ekle[şs]tirilmi[şs]tir/i

const DENIZBANK_INCOMING_ACCOUNT_REGEX =
  /(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)['’][dt][ae]\s+(.+?)\s+g[öo]ndericisinden\s+([\d-]+)\s+numaral[ıi]\s+hesab[ıi]n[ıi]za\s+(FAST|HAVALE|EFT)\s+ile\s+([\d.,]+)\s+(?:TL|TRY)\s+tutar[ıi]nda\s+para\s+giri[şs]i\s+ger[çc]ekle[şs]mi[şs]tir/i

// --- Parsers ----------------------------------------------------------------

export function parseDenizbankCardSms(text: string): ParsedCardSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(DENIZBANK_CARD_REGEX)
  if (!m) return null

  const [, datePart, timePart, lastFour, merchant, amountStr, currency] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'card',
    spentAt: toIsoDate(datePart!, timePart!),
    lastFour: lastFour!,
    merchant: merchant!.trim(),
    amount,
    ...(currency && !['TL', 'TRY'].includes(currency.toUpperCase()) ? { currency: currency.toUpperCase() as ParsedCardSms['currency'] } : {}),
  }
}

export function parseYapikrediCardSms(text: string): ParsedCardSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(YAPIKREDI_CARD_REGEX)
  if (!m) return null

  const [, lastFour, datePart, timePart, merchant, amountStr] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'card',
    spentAt: toIsoDate(datePart!, timePart!),
    lastFour: lastFour!,
    merchant: merchant!.trim(),
    amount,
  }
}

export function parseDenizbankAccountSms(text: string): ParsedAccountSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(DENIZBANK_ACCOUNT_REGEX)
  if (!m) return null

  const [, datePart, timePart, counterparty, accountNumber, dirSuffix, amountStr, txType] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'account',
    occurredAt: toIsoDate(datePart!, timePart!),
    accountNumber: accountNumber!,
    counterparty: counterparty!.trim(),
    amount,
    direction: dirSuffix?.toLowerCase() === 'dan' ? 'out' : 'in',
    transactionType: txType!,
  }
}

/** DenizBank'in tam maskeli kart numarasi ve TRY kullanan yeni bildirim formati. */
export function parseDenizbankMaskedCardSms(text: string): ParsedCardSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(DENIZBANK_MASKED_CARD_REGEX)
  if (!m) return null

  const [, lastFour, datePart, timePart, merchant, amountStr] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'card',
    spentAt: toIsoDate(datePart!, timePart!),
    lastFour: lastFour!,
    merchant: merchant!.trim(),
    amount,
  }
}

/** DenizKartim'in tutari merchant bilgisinden once yazan bildirim formati. */
export function parseDenizbankCardTransactionSms(text: string): ParsedCardSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(DENIZBANK_CARD_TRANSACTION_REGEX)
  if (!m) return null

  const [, lastFour, datePart, timePart, amountStr, merchant] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'card',
    spentAt: toIsoDate(datePart!, timePart!),
    lastFour: lastFour!,
    merchant: merchant!.trim(),
    amount,
  }
}

/** DenizBank'in FAST/HAVALE turunu tutardan once yazan gelen transfer formati. */
export function parseDenizbankIncomingAccountSms(text: string): ParsedAccountSms | null {
  const normalized = normalizeSmsWhitespace(text)
  const m = normalized.match(DENIZBANK_INCOMING_ACCOUNT_REGEX)
  if (!m) return null

  const [, datePart, timePart, counterparty, accountNumber, txType, amountStr] = m
  const amount = parseAmount(amountStr!)
  if (amount === null) return null

  return {
    type: 'account',
    occurredAt: toIsoDate(datePart!, timePart!),
    accountNumber: accountNumber!,
    counterparty: counterparty!.trim(),
    amount,
    direction: 'in',
    transactionType: txType!,
  }
}

// B016 bankası + saniyeli tam bildirim: bakiye alanı yalnız bağlamdır.
const YAPIKREDI_INCOMING_ACCOUNT_REGEX =
  /^(\d{2,}\*+\d{3,})\s+hesab[ıi]n[ıi]za,\s*(.+?)\s+taraf[ıi]ndan\s+([\d.,]+)\s+TL\s+(FAST|HAVALE|EFT)\s+[öo]demesi\s+gelmi[şs]tir\.\s+G[üu]ncel\s+Bakiye\s+-?[\d.,]+\s+TL\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})\s+B016$/i

export function parseYapikrediIncomingAccountSms(text: string): ParsedAccountSms | null {
  const match = normalizeSmsWhitespace(text).match(YAPIKREDI_INCOMING_ACCOUNT_REGEX)
  if (!match) return null
  const [, accountNumber, counterparty, amountStr, transactionType, datePart, timePart] = match
  const amount = parseAmount(amountStr!)
  if (amount === null) return null
  return {
    type: 'account',
    occurredAt: toIsoDate(datePart!.replaceAll('/', '.'), timePart!),
    accountNumber: accountNumber!,
    counterparty: counterparty!.trim(),
    amount,
    direction: 'in',
    transactionType: transactionType!.toUpperCase(),
  }
}

// DenizBank aynı alışverişi maskeli kart ve son dört hane şablonlarıyla bildirir.
// Yalnız saniyeli TL alışverişlerinde şablon dışındaki ortak banka verisini kullan.
export function cardSmsIdentity(text: string): string {
  const purchase = parseDenizbankCardSms(text) ?? parseDenizbankMaskedCardSms(text)
  if (!purchase || purchase.currency) return normalizeSmsWhitespace(text)
  return JSON.stringify(['denizbank-try-v1', purchase.lastFour, purchase.spentAt,
    purchase.merchant, purchase.amount.toFixed(2)])
}

export function parseSms(text: string): ParsedSms | null {
  return (
    parseDenizbankCardSms(text) ??
    parseDenizbankMaskedCardSms(text) ??
    parseDenizbankCardTransactionSms(text) ??
    parseYapikrediCardSms(text) ??
    parseDenizbankAccountSms(text) ??
    parseDenizbankIncomingAccountSms(text) ??
    parseYapikrediIncomingAccountSms(text)
  )
}

/**
 * İçerik-hash fallback'ı saniyesiz iki gerçek hesap hareketini ayıramaz.
 * Bu formatta provider/device event ID olmadan otomatik finansal write yapılmaz.
 */
export function accountSmsNeedsExternalEventId(parsed: ParsedSms): boolean {
  return parsed.type === 'account' && /T\d{2}:\d{2}\+03:00$/.test(parsed.occurredAt)
}

// Kategori tahmini KASITLI olarak burada YOK. Kanonik kaynak src/utils/categories.ts
// (inferExpenseCategory, 13 kategori, whole-word matcher). Edge fonksiyonu
// (supabase/functions/parse-sms) kendi kategori aynasını categories.ts'ten türetir.
// Bu dosya yalnız edge'in SMS PARSING regex'lerinin test edilebilir aynasıdır.
