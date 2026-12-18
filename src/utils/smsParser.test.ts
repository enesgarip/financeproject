import { describe, expect, it } from 'vitest'
import {
  accountSmsNeedsExternalEventId,
  cardSmsIdentity,
  normalizeSmsWhitespace,
  parseDenizbankAccountSms,
  parseDenizbankCardTransactionSms,
  parseDenizbankCardSms,
  parseDenizbankIncomingAccountSms,
  parseDenizbankMaskedCardSms,
  parseSms,
  parseYapikrediCardSms,
  parseYapikrediIncomingAccountSms,
} from './smsParser'

// -- Whitespace normalization -------------------------------------------------

describe('saniyesiz hesap transferleri', () => {
  for (const kind of ['FAST', 'HAVALE', 'EFT']) {
    for (const direction of ['gondericisinden 123-456 numarali hesabiniza', 'alicisina 123-456 numarali hesabinizdan']) {
      it(`${kind} ${direction}: dakika hassasiyeti korunur`, () => {
        const result = parseSms(`15.09.2026 12:10'da TEST ${direction} 123,45 TL tutarinda ${kind} islemi gerceklesmistir.`)
        expect(result?.type).toBe('account')
        expect(result && accountSmsNeedsExternalEventId(result)).toBe(true)
        if (result?.type === 'account') {
          expect(result.amount).toBe(123.45)
          expect(result.occurredAt).toBe('2026-09-15T12:10+03:00')
        }
      })
    }
  }
})

describe('normalizeSmsWhitespace', () => {
  it('satır sonlarını tek boşluğa çevirir', () => {
    expect(normalizeSmsWhitespace('satir1\nsatir2\r\nsatir3')).toBe('satir1 satir2 satir3')
  })

  it('çoklu boşlukları tek boşluğa indirger', () => {
    expect(normalizeSmsWhitespace('a   b  c')).toBe('a b c')
  })

  it('baş/son boşlukları temizler', () => {
    expect(normalizeSmsWhitespace('  merhaba  ')).toBe('merhaba')
  })
})

// -- DenizBank kart SMS'leri --------------------------------------------------

describe('parseDenizbankCardSms', () => {
  it('USD işleminde döviz tutarını ve saniyeli tarihi korur; TRY eski TL sözleşmesini korur', () => {
    const sms = 'Degerli Musterimiz, 07.11.2026 19:37:28 tarihinde 9032 ile biten kartinizla, STEAMGAMES.COM 4259522 firmasindan, 59,99 USD islem yapilmistir. Bilgi:08502220800 B002'
    for (const currency of ['USD', 'EUR', 'GBP']) {
      expect(parseSms(sms.replace('USD', currency))).toEqual({ type: 'card', spentAt: '2026-11-07T19:37:28+03:00', lastFour: '9032', merchant: 'STEAMGAMES.COM 4259522', amount: 59.99, currency })
    }
    expect(parseSms(sms.replace('USD', 'TRY'))).not.toHaveProperty('currency')
    expect(parseSms(sms.replace('USD', 'AUD'))).toBeNull()
  })
  const SAMPLE = 'Degerli Musterimiz, 23.06.2026 15:18:21 tarihinde 9032 ile biten kartinizla, FINDEKS FINANSAL YONETI firmasindan, 200 TL islem yapilmistir.'

  it('standart DenizBank kart SMS parse eder', () => {
    const result = parseDenizbankCardSms(SAMPLE)
    expect(result).toEqual({
      type: 'card',
      spentAt: '2026-06-23T15:18:21+03:00',
      lastFour: '9032',
      merchant: 'FINDEKS FINANSAL YONETI',
      amount: 200,
    })
  })

  it('satır sonu içeren SMS parse eder', () => {
    const withNewlines = 'Degerli Musterimiz,\n23.06.2026 15:18:21 tarihinde\n9032 ile biten kartinizla,\nFINDEKS FINANSAL YONETI firmasindan,\n200 TL islem yapilmistir.'
    const result = parseDenizbankCardSms(withNewlines)
    expect(result).not.toBeNull()
    expect(result!.lastFour).toBe('9032')
    expect(result!.amount).toBe(200)
  })

  it('\\r\\n satır sonlarını da işler', () => {
    const withCrLf = 'Degerli Musterimiz,\r\n23.06.2026 15:18:21 tarihinde 9032 ile biten kartinizla, MIGROS firmasindan, 1.234,56 TL islem yapilmistir.'
    const result = parseDenizbankCardSms(withCrLf)
    expect(result).not.toBeNull()
    expect(result!.amount).toBe(1234.56)
    expect(result!.merchant).toBe('MIGROS')
  })

  it('binlik ayırıcılı tutarı doğru parse eder (1.234,56)', () => {
    const sms = 'Degerli Musterimiz, 01.01.2026 10:00:00 tarihinde 1234 ile biten kartinizla, TRENDYOL firmasindan, 1.234,56 TL islem yapilmistir.'
    const result = parseDenizbankCardSms(sms)
    expect(result).not.toBeNull()
    expect(result!.amount).toBe(1234.56)
  })

  it('ondalıksız tam sayı tutarı parse eder', () => {
    const sms = 'Degerli Musterimiz, 01.01.2026 10:00:00 tarihinde 1234 ile biten kartinizla, BIM firmasindan, 50 TL islem yapilmistir.'
    const result = parseDenizbankCardSms(sms)
    expect(result).not.toBeNull()
    expect(result!.amount).toBe(50)
  })

  it('eşleşmeyen metin için null döner', () => {
    expect(parseDenizbankCardSms('rastgele metin')).toBeNull()
  })

  it('sıfır tutar için null döner', () => {
    const sms = 'Degerli Musterimiz, 01.01.2026 10:00:00 tarihinde 1234 ile biten kartinizla, TEST firmasindan, 0 TL islem yapilmistir.'
    expect(parseDenizbankCardSms(sms)).toBeNull()
  })
})

describe('DenizBank alternatif kart SMS formatları', () => {
  it('tam maskeli kart ve noktalı TRY tutarını parse eder', () => {
    const sms = 'Degerli Musterimiz 123456******9032 kartinizla 1.08.2026 09:13:42 tarihinde MAGAZA isyerinden yapilan 123.45 TRY tutarindaki islem bilginiz disindaysa bankanizi arayiniz.'
    expect(parseDenizbankMaskedCardSms(sms)).toEqual({
      type: 'card',
      spentAt: '2026-08-01T09:13:42+03:00',
      lastFour: '9032',
      merchant: 'MAGAZA',
      amount: 123.45,
    })
  })

  it('İngilizce karma binlik/ondalık ayracını kuruş hassasiyetinde parse eder', () => {
    const sms = 'Degerli Musterimiz 123456******9032 kartinizla 1.08.2026 09:13:42 tarihinde MAGAZA isyerinden yapilan 1,234.56 TRY tutarindaki islem bilginiz disindaysa bankanizi arayiniz.'
    expect(parseDenizbankMaskedCardSms(sms)?.amount).toBe(1234.56)
  })

  it('tutarı merchant bilgisinden önce yazan kart SMSini parse eder', () => {
    const sms = 'Degerli Musterimiz 9032 ile biten kartinizla, 31.07.2026 09:13:42 tarihinde,203,50 TL tutarinda, INTERNET MAGAZA kurumuna ait otomatik odeme talimatiniz gerceklestirilmistir.'
    expect(parseDenizbankCardTransactionSms(sms)).toEqual({
      type: 'card',
      spentAt: '2026-07-31T09:13:42+03:00',
      lastFour: '9032',
      merchant: 'INTERNET MAGAZA',
      amount: 203.5,
    })
  })
})

// -- Yapı Kredi kart SMS'leri -------------------------------------------------

describe('parseYapikrediCardSms', () => {
  const SAMPLE = 'Sayin ENES GARIP, 7735 ile biten Hepsiburada Worldcard kartinizla 23.03.2026 saat 10:30\'de,HEPSIPAY *HEPSIBURADA is yerinden 31.834,00 TL islem yapilmistir.'

  it('standart Yapı Kredi kart SMS parse eder', () => {
    const result = parseYapikrediCardSms(SAMPLE)
    expect(result).toEqual({
      type: 'card',
      spentAt: '2026-03-23T10:30+03:00',
      lastFour: '7735',
      merchant: 'HEPSIPAY *HEPSIBURADA',
      amount: 31834,
    })
  })

  it('satır sonu içeren SMS parse eder', () => {
    const withNewlines = 'Sayin ENES GARIP,\n7735 ile biten Hepsiburada Worldcard kartinizla\n23.03.2026 saat 10:30\'de,\nHEPSIPAY *HEPSIBURADA is yerinden\n31.834,00 TL islem yapilmistir.'
    const result = parseYapikrediCardSms(withNewlines)
    expect(result).not.toBeNull()
    expect(result!.lastFour).toBe('7735')
    expect(result!.amount).toBe(31834)
  })

  it('küçük tutarlı Yapı Kredi SMS parse eder', () => {
    const sms = 'Sayin ENES GARIP, 4455 ile biten World kartinizla 15.06.2026 saat 14:22\'de, STARBUCKS is yerinden 89,50 TL islem yapilmistir.'
    const result = parseYapikrediCardSms(sms)
    expect(result).not.toBeNull()
    expect(result!.lastFour).toBe('4455')
    expect(result!.merchant).toBe('STARBUCKS')
    expect(result!.amount).toBe(89.5)
  })

  it('eşleşmeyen metin için null döner', () => {
    expect(parseYapikrediCardSms('farkli banka SMS\'i')).toBeNull()
  })
})

// -- DenizBank hesap hareketi SMS'leri ----------------------------------------

describe('parseYapikrediIncomingAccountSms', () => {
  const sms = '52***047 hesabiniza, EN***** GA***** tarafindan 34.820,00 TL FAST odemesi gelmistir. Guncel Bakiye 34.905,37 TL 07/11/2026 15:31:54 B016'

  it('gerçek gelen FAST formatını maskesi, tutarı ve Türkiye saatiyle tanır; güncel bakiyeyi tutar saymaz', () => {
    const expected = { type: 'account', occurredAt: '2026-11-07T15:31:54+03:00', accountNumber: '52***047', counterparty: 'EN***** GA*****', amount: 34820, direction: 'in', transactionType: 'FAST' }
    expect(parseYapikrediIncomingAccountSms(sms)).toEqual(expected)
    expect(parseSms(sms)).toEqual(expected)
    expect(accountSmsNeedsExternalEventId(parseSms(sms)!)).toBe(false)
  })

  it('satır sonu, Türkçe harf ve alternatif transfer türünü destekler', () => {
    const text = '52***047 hesabınıza,\n AYŞE YILMAZ tarafından 1.234,56 TL EFT ödemesi gelmiştir.\nGüncel Bakiye 9.999,99 TL 07/11/2026 15:31:54 B016'
    expect(parseSms(text)).toMatchObject({ amount: 1234.56, counterparty: 'AYŞE YILMAZ', transactionType: 'EFT', direction: 'in' })
  })

  it.each([
    sms.replace('34.820,00 TL FAST', '0,00 TL FAST'),
    sms.replace('15:31:54', '15:31'),
    sms.replace('B016', 'B002'),
    sms.replace('52***047', '***047'),
    sms.replace('07/11/2026', 'tarih yok'),
    sms.replace('gelmistir', 'iptal edilmistir'),
  ])('kanıtsız/eksik formatı otomatik hareket saymaz: %s', text => {
    expect(parseYapikrediIncomingAccountSms(text)).toBeNull()
  })
})

describe('parseDenizbankAccountSms', () => {
  const OUTGOING = 'Degerli Musterimiz, 24.06.2026 21:40:15\'da Ipek Bayram alicisina 4230-13300128-351 numarali hesabinizdan 600,00 TL tutarinda FAST islemi gerceklesmistir.'
  const INCOMING = 'Degerli Musterimiz, 24.06.2026 21:40:15\'da Ipek Bayram gondericisinden 4230-13300128-351 numarali hesabiniza 600,00 TL tutarinda FAST islemi gerceklesmistir.'

  it('giden havale parse eder (direction=out)', () => {
    const result = parseDenizbankAccountSms(OUTGOING)
    expect(result).toEqual({
      type: 'account',
      occurredAt: '2026-06-24T21:40:15+03:00',
      accountNumber: '4230-13300128-351',
      counterparty: 'Ipek Bayram',
      amount: 600,
      direction: 'out',
      transactionType: 'FAST',
    })
  })

  it('gelen havale parse eder (direction=in)', () => {
    const result = parseDenizbankAccountSms(INCOMING)
    expect(result).not.toBeNull()
    expect(result!.direction).toBe('in')
    expect(result!.counterparty).toBe('Ipek Bayram')
  })

  it('satır sonu içeren hesap SMS parse eder', () => {
    const withNewlines = 'Degerli Musterimiz,\n24.06.2026 21:40:15\'da\nIpek Bayram alicisina\n4230-13300128-351 numarali hesabinizdan\n600,00 TL tutarinda FAST islemi gerceklesmistir.'
    const result = parseDenizbankAccountSms(withNewlines)
    expect(result).not.toBeNull()
    expect(result!.direction).toBe('out')
    expect(result!.amount).toBe(600)
  })

  it('eşleşmeyen metin için null döner', () => {
    expect(parseDenizbankAccountSms('kart harcamasi mesaji')).toBeNull()
  })
})

describe('parseDenizbankIncomingAccountSms', () => {
  it('FAST ile gelen yeni hesap bildirimini parse eder', () => {
    const sms = "Degerli Musterimiz 31.07.2026 09:13:42'da ALI VELI gondericisinden 4230-13300128-351 numarali hesabiniza FAST ile 1.234,56 TL tutarinda para girisi gerceklesmistir."
    const parsed = parseDenizbankIncomingAccountSms(sms)
    expect(parsed).toEqual({
      type: 'account',
      occurredAt: '2026-07-31T09:13:42+03:00',
      accountNumber: '4230-13300128-351',
      counterparty: 'ALI VELI',
      amount: 1234.56,
      direction: 'in',
      transactionType: 'FAST',
    })
    expect(accountSmsNeedsExternalEventId(parsed!)).toBe(false)
  })

  it('dakika hassasiyetli TRY havale bildirimini parse eder', () => {
    const sms = "Sayin MUSTERI, 31.07.2026 09:13'da SIRKET gondericisinden 4230-13300128-351 numarali hesabiniza HAVALE ile 600,00 TRY tutarinda para girisi gerceklesmistir."
    const parsed = parseDenizbankIncomingAccountSms(sms)
    expect(parsed?.occurredAt).toBe('2026-07-31T09:13+03:00')
    expect(accountSmsNeedsExternalEventId(parsed!)).toBe(true)
  })

  it('2026-09-08 vakası: gerçek FAST SMS\'inde gönderici adı olduğu gibi çıkar (kişisel alacak eşlemesinin girdisi)', () => {
    const sms =
      "Degerli Musterimiz, 08.09.2026 18:33:58'da FURKAN KURTULDU gondericisinden 4230-13300128-351 numarali hesabiniza FAST ile 8.000,00 TL tutarinda para girisi gerceklesmistir. Bilgi:08502220800 Mersis:0292008449600341 B002"
    const parsed = parseDenizbankIncomingAccountSms(sms)
    expect(parsed).toEqual({
      type: 'account',
      occurredAt: '2026-09-08T18:33:58+03:00',
      accountNumber: '4230-13300128-351',
      counterparty: 'FURKAN KURTULDU',
      amount: 8000,
      direction: 'in',
      transactionType: 'FAST',
    })
    expect(accountSmsNeedsExternalEventId(parsed!)).toBe(false)
  })
})

// -- parseSms (tüm bankalar) --------------------------------------------------

describe('parseSms', () => {
  it('DenizBank kart SMS tanır', () => {
    const sms = 'Degerli Musterimiz, 23.06.2026 15:18:21 tarihinde 9032 ile biten kartinizla, MIGROS firmasindan, 150,75 TL islem yapilmistir.'
    const result = parseSms(sms)
    expect(result).not.toBeNull()
    expect(result!.type).toBe('card')
  })

  it('Yapı Kredi kart SMS tanır', () => {
    const sms = 'Sayin ENES GARIP, 7735 ile biten Worldcard kartinizla 10.06.2026 saat 09:15\'de, NETFLIX is yerinden 99,99 TL islem yapilmistir.'
    const result = parseSms(sms)
    expect(result).not.toBeNull()
    expect(result!.type).toBe('card')
  })

  it('DenizBank hesap hareketi SMS tanır', () => {
    const sms = 'Degerli Musterimiz, 24.06.2026 21:40:15\'da Ali Veli alicisina 1234567890 numarali hesabinizdan 100 TL tutarinda EFT islemi gerceklesmistir.'
    const result = parseSms(sms)
    expect(result).not.toBeNull()
    expect(result!.type).toBe('account')
  })

  it('tanınmayan SMS formatı için null döner', () => {
    expect(parseSms('Hesabiniza 500 TL yatirilmistir.')).toBeNull()
    expect(parseSms('')).toBeNull()
    expect(parseSms('Kredi karti borcunuz 1.500 TL.')).toBeNull()
  })
})

describe('Türkçe banka bildirimleri', () => {
  it('otomatik ödeme kurumunu ve referansı kesmeden okur', () => {
    const sms = '9032 ile biten kartınızla, 31.07.2026 09:13:42 tarihinde, 1.203,50 TL tutarında, İSKİ 123456 kurumuna ait otomatik ödeme talimatınız gerçekleştirilmiştir.'
    expect(parseSms(sms)).toMatchObject({ type: 'card', merchant: 'İSKİ 123456', amount: 1203.5 })
    expect(parseSms(sms.replace('gerçekleştirilmiştir', 'gerçekleştirilememiştir'))).toBeNull()
  })
  it('saat ekini ve büyük harfli çıkış yönünü tanır', () => {
    const sms = '31.07.2026 16:45:03’te ÖRNEK AŞ alıcısına 123-45 numaralı hesabınızDAN 29,90 TL tutarında FAST işlemi'
    expect(parseSms(sms)).toMatchObject({ type: 'account', counterparty: 'ÖRNEK AŞ', direction: 'out', amount: 29.9 })
  })
  it('Yapı Kredi mesajındaki Türkçe iş yeri metnini korur', () => {
    expect(parseSms('1234 ile biten World kartınızla 31.07.2026 saat 18:30’da, ŞOK MARKET iş yerinden 78,90 TL işlem')).toMatchObject({ merchant: 'ŞOK MARKET', amount: 78.9 })
  })
})

describe('DenizBank iki farklı alışveriş bildirimi', () => {
  const masked = 'Degerli Musterimiz, 123456******4321 kartinizla 18.12.2026 20:50:33 tarihinde IYZICO/AMAZON.COM.TR isyerinden yapilan 1578.9 TRY tutarindaki islem bilginiz disindaysa bankanizi arayiniz. B002'
  const short = 'Degerli Musterimiz, 18.12.2026 20:50:33 tarihinde 4321 ile biten kartinizla, IYZICO/AMAZON.COM.TR firmasindan, 1578,9 TL islem yapilmistir. Bilgi: B002'
  it('farklı şablon ve ondalık ayraçları tek kimliğe çevirir', () => {
    expect(parseSms(masked)).toEqual(parseSms(short))
    expect(parseSms(short)).toMatchObject({ amount: 1578.9, spentAt: '2026-12-18T20:50:33+03:00' })
    expect(cardSmsIdentity(masked)).toBe(cardSmsIdentity(short))
    expect(cardSmsIdentity(masked)).toBe(cardSmsIdentity(short.replace('1578,9', '1.578,90')))
  })
  it.each([['4321', '4322'], ['20:50:33', '20:50:34'], ['18.12', '19.12'],
    ['1578,9', '1578,91'], ['AMAZON', 'MAGAZA'], ['TL', 'USD']])('%s değişince ayırır', (from, to) => {
    expect(cardSmsIdentity(masked)).not.toBe(cardSmsIdentity(short.replace(from, to)))
  })
})
