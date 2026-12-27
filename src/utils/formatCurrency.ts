/**
 * TL para/sayı biçimleme (gösterim) ve serbest metinden sayı ayrıştırma (giriş).
 *
 * `parseNumber` Türkçe kullanıcı girdisinin dağınıklığını tolere eder: "1.234,56",
 * "1234.56", "₺1.000", "5k" (=5000) gibi yazımları tek sayıya çevirir. Binlik/ondalık
 * ayıracını son ayıracın konumundan tahmin eder (TR'de virgül ondalık, nokta binlik).
 * Not: bu sadece GİRİŞ ayrıştırması; para hesap/yuvarlama hâlâ money.ts'in işi.
 */
export function formatCurrency(value: number | null | undefined) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value ?? 0)
}

const SERIT_PLAIN = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
const SERIT_DECIMAL = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export type SeritAmountOptions = {
  /** Varsayılan 2 ondalık; açıkça 0 verilirse tam sayı gösterilir. */
  decimals?: 0 | 2
  /** Gelir satırlarında artı işareti gösterilir (`+62.000,00`). */
  signed?: boolean
}

/**
 * Şerit dilinin para biçimi: **sembol sonda**, varsayılan iki ondalık
 * (`12.480,62 ₺`). `formatCurrency`'den kasıtlı olarak ayrı — o, sembolü öne alan
 * `Intl` `style:'currency'` çıktısını verir ve dönüştürülmemiş ekranlar onu
 * kullanmaya devam eder.
 *
 * Rakam ve birim ayrı döner çünkü kahraman rakamında birim ayrı punto/renkte
 * dizilir; tek string isteyen çağıran `formatSeritAmount` kullanır.
 *
 * Negatifte U+2212 (−) kullanılır, ASCII tire değil: monospace'te tam genişlikte
 * durur ve tabular hizayı bozmaz.
 */
export function formatSeritParts(value: number | null | undefined, options?: SeritAmountOptions) {
  const v = value ?? 0
  const format = options?.decimals === 0 ? SERIT_PLAIN : SERIT_DECIMAL
  const sign = v < 0 ? '−' : options?.signed && v > 0 ? '+' : ''
  return { amount: `${sign}${format.format(Math.abs(v))}`, unit: '₺' }
}

export function formatSeritAmount(value: number | null | undefined, options?: SeritAmountOptions) {
  const { amount, unit } = formatSeritParts(value, options)
  return `${amount} ${unit}`
}

/** Tahmini planda sıfır, henüz tutarı bilinmeyen bir faturayı temsil eder. */
export function formatPlannedAmount(value: number, estimated: boolean, formatAmount: (value: number) => string) {
  if (!estimated) return formatAmount(value)
  return value <= 0 ? 'Tutar bekleniyor' : `Yaklaşık ${formatAmount(value)}`
}

const COMPACT_FORMAT = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

/**
 * Dar alan için kısa TL (eksen etiketi, takvim hücresi).
 * Milyon basamağı şart: ₺1.787.291 "₺1787K" diye yazılıyordu. Ondalık ayıracı
 * tr-TR (virgül). İşaret korunur — negatif bakiye eksende görünmeliydi.
 */
export function formatCompactCurrency(value: number | null | undefined) {
  const v = value ?? 0
  const abs = Math.abs(v)
  const sign = v < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}₺${COMPACT_FORMAT.format(abs / 1_000_000)}M`
  if (abs >= 1_000) {
    const roundedThousands = Math.round(abs / 1_000)
    if (roundedThousands >= 1_000) {
      return `${sign}₺${COMPACT_FORMAT.format(abs / 1_000_000)}M`
    }
    // 10 binin altında bir ondalık: 4.800 → "4,8K" (takvim hücresinde "5b" diye
    // yuvarlanınca tutar tanınmıyordu — UX turu B21).
    if (abs < 10_000) return `${sign}₺${COMPACT_FORMAT.format(abs / 1_000)}K`
    return `${sign}₺${COMPACT_FORMAT.format(roundedThousands)}K`
  }
  return `${sign}₺${COMPACT_FORMAT.format(abs)}`
}

const PERCENT_FORMAT = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/**
 * tr-TR yüzde: işaret önde, **% sayıdan önce**, ondalık virgül → "%16,2".
 * İngilizce dizilim ("16.2%") aynı satırdaki ₺1.150.000,00 ile çelişiyordu.
 */
export function formatPercent(value: number | null | undefined, options?: { signed?: boolean }) {
  const v = value ?? 0
  const sign = v < 0 ? '-' : options?.signed && v > 0 ? '+' : ''
  return `${sign}%${PERCENT_FORMAT.format(Math.abs(v))}`
}

export function formatNumber(value: number | null | undefined) {
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: 2,
  }).format(value ?? 0)
}

export function parseNumber(value: FormDataEntryValue | null) {
  const raw = String(value ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s/g, '')
    .replace(/₺|tl/g, '')
    .replace(/−/g, '-')

  if (!raw) return 0
  const result = parseNormalizedNumber(raw)
  return Number.isFinite(result) ? result : 0
}

// Katı ayrıştırıcıya hata bilgisini kaybetmeden döndür.
function parseNormalizedNumber(raw: string) {
  const multiplier = raw.endsWith('k') ? 1000 : 1
  let normalized = multiplier === 1000 ? raw.slice(0, -1) : raw

  if (normalized.includes('.') && normalized.includes(',')) {
    const lastDot = normalized.lastIndexOf('.')
    const lastComma = normalized.lastIndexOf(',')
    const decimalSeparator = lastComma > lastDot ? ',' : '.'
    const thousandsSeparator = decimalSeparator === ',' ? '.' : ','
    normalized = normalized.replaceAll(thousandsSeparator, '').replace(decimalSeparator, '.')
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.')
  } else if ((normalized.match(/\./g) ?? []).length > 1) {
    normalized = normalized.replaceAll('.', '')
  } else if (/^[+-]?\d{1,3}\.\d{3}$/.test(normalized)) {
    normalized = normalized.replace('.', '')
  }

  const parsed = Number(normalized)
  // multiplier ("5k" → 5000) sonuca uygulanır. Önceden hesaplanıp yalnız 'k'
  // harfini kesmek için kullanılıyor, çarpılmıyordu → "5k" 5000 yerine 5 veriyordu.
  return parsed * multiplier
}

/** HTML number input değeridir: nokta ondalıktır, yerel binlik değildir. */
export function parseNativeNumber(value: FormDataEntryValue | null | undefined): number {
  const raw = String(value ?? '').trim()
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return NaN
  const result = Number(raw)
  return Number.isFinite(result) ? result : NaN
}

/** Yazma sınırında geçersiz metni gerçek sıfırdan ayırır; legacy parser değişmez. */
export function parseNumberStrict(value: FormDataEntryValue | null | undefined): number {
  const raw = String(value ?? '').trim().toLocaleLowerCase('tr-TR')
    .replace(/^(?:₺|tl)\s*|\s*(?:₺|tl)$/g, '').replace(/\s/g, '').replace(/−/g, '-')
  const digits = raw.replace(/^[+-]/, '').replace(/k$/, '')
  if (!digits || !/^(?:\d+(?:[.,]\d+)?|[.,]\d+|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?)$/.test(digits)) return NaN
  // Tek virgül ondalık olabilir. Birden çok tam grup varsa hepsi binliktir.
  const grouped = /^\d{1,3}(?:,\d{3}){2,}$/.test(digits)
  const result = parseNormalizedNumber(grouped ? raw.replaceAll(',', '') : raw)
  return Number.isFinite(result) ? result : NaN
}
