# Denge

<img src="public/icon.svg" width="64" height="64" alt="Denge safir uygulama simgesi" />

[English](README.md) · **Türkçe**

**Aylık harcamalarını, hesap bakiyelerini ve yaklaşan ödemelerini tek yerde gör.**

Denge tek kişilik, Türkçe bir finans uygulamasıdır. Banka hesapları, nakit,
kredi kartları, krediler, kişisel borçlar ve planlı ödemeler aynı aylık görünümü
besler. Neye ne kadar harcadığını, hangi faturaların beklediğini ve ay sonunda
ne kadar nakdin kalabileceğini görebilirsin.

`React · TypeScript · Supabase · PWA` · Türk lirası · Türkçe arayüz

![Denge Özet ekranı, aylık harcama ve fatura durumu](docs/screenshots/dashboard.png)

## Hangi iş nerede?

| Ekran | Yapabileceklerin |
| --- | --- |
| **Özet** | Kayıtlı aylık harcamayı kategoriye göre, cari ayın fatura ve aboneliklerini, nakdi ve yaklaşan vadeleri gör. |
| **Hesaplar** | Banka ve nakit bakiyelerini gör veya kredi kartlarına geç. Hareket kaydet, ekstreleri incele, PDF aktar, provizyon ve taksitleri takip et. |
| **Ödemeler** | Yaklaşan ödemeleri ve tahsilatları listede veya takvimde gör. Kayıtlı planları ve gider gruplarını yönet. Bütçe, birikim hedefleri ve alışveriş araçlarına buradan ulaş. |
| **Varlıklar** | Varlıklarını, maaş geçmişini, altın ve hisse işlemlerini, araç giderlerini takip et. |
| **Kişiler · Krediler** | Kişisel borç, alacak ve Sadece takip kayıtlarına ulaş. Kredilerin kalan taksitlerini incele. |
| **Analiz** | Gelir, gider, net değer ve işlem geçmişini incele. Ay kapanışını kontrol et, rapor çıkar veya Asistan'ı aç. |
| **Kontrol** | Veri bulgularını incele, desteklenen düzeltmeleri uygula, yedek ve bildirim ayarlarını yönet veya kullanım istatistiklerine bak. |

Telefonda **Diğer**, Kişiler, Krediler, Analiz ve Kontrol'ü açar. Üstteki
**İşlem** sık kullanılan kayıt işlerini toplar. **Ara ve keşfet** özellikleri
adına veya yapılacak işe göre bulur. Uygulama sistem temasını izler ve elle açık
ya da koyu tema seçilebilir. Tutar gizleme tercihi ekranlar arasında geçerlidir.

Denge ana ekrana eklenebilir, çevrimdışı arayüz kabuğunu açabilir ve Web Push
bildirimi gönderebilir. Desteklenen kayıtlar için SMS işleme ve ekstre içe
aktarma kullanılır. DenizBank ve Yapı Kredi ekstreleri tarayıcıda ayrıştırılır.
Tanınmayan formatlarda Gemini üzerinden ayrıştırma devreye girebilir. Aylık
kart talimatları eşleşen fatura ayını, banka işlem gününü ve gerçek tutarı
gösterir. Elle ödenen planlarda kayıt eylemi bulunur.
[Arayüz mimarisi](docs/UI_ARCHITECTURE.md) · [Rota haritası](docs/PROJECT_CONTEXT.md#route-model)

## Ekran görüntüleri

Görseller 5 Aralık 2026'da çalışan uygulamada sentetik demo verileriyle çekildi.
[Tüm görseller ve yeniden çekim adımları](docs/screenshots/README.md)

| Telefonda Özet | Koyu temada Özet |
| --- | --- |
| ![Telefonda Özet](docs/screenshots/dashboard-mobile.png) | ![Koyu temada Özet](docs/screenshots/dashboard-dark.png) |

| Hesaplar ve kartlar | Varlıklar |
| --- | --- |
| ![Hesaplar ve kartlar](docs/screenshots/accounts.png) | ![Varlıklar](docs/screenshots/assets.png) |
| **Yaklaşan ödemeler** | **Analiz** |
| ![Yaklaşan ödemeler](docs/screenshots/payments.png) | ![Analiz](docs/screenshots/analysis.png) |
| **Bütçe ve hedefler** | **Veri kontrolü** |
| ![Bütçe ve hedefler](docs/screenshots/planning.png) | ![Veri kontrolü](docs/screenshots/control.png) |

[Giriş](docs/screenshots/login.png) · [Kredi kartları](docs/screenshots/credit-cards.png) · [Krediler](docs/screenshots/loans.png) · [Asistan](docs/screenshots/assistant.png) · [Alsam mı?](docs/screenshots/decision.png)

## Gizlilik & güvenlik

> - Finans kayıtları **senin kendi Supabase projende** tutulur. AI asistan
>   kullanıldığında soru ve finansal özet Google Gemini'ye gönderilir;
>   AI fiş/ekstre okumasında seçilen içerik Edge Function üzerinden iletilir.
> - Her tabloda satır seviyesi güvenlik (RLS): politikalar finans kayıtlarını
>   oturum açan hesapla sınırlar.
> - İstemciye yalnızca **anon key** gider; **service role** anahtarı client'a
>   hiçbir zaman konmaz.
> - Frontend filtrelemesine güvenilmez — yetki veritabanında zorlanır.

## Para modeli (güven temeli)

Finans uygulamasında en kritik nokta paranın kesinliğidir. Denge parayı
veritabanında `numeric`, ledger tablolarında ise **işaretli integer kuruş** olarak
tutar; JS tarafındaki tüm yuvarlama/karşılaştırma tek bir çekirdekten
(`src/utils/money.ts`) geçer. Kart borcu, banka bakiyesi, kredi özeti ve kart borç
kırılımı gibi büyük para rakamları ya olaylardan türetilir ya da yazma anında
veritabanı trigger'ıyla korunur — böylece tutarsızlık matematiksel olarak
imkânsız hale gelir. Düzeltmeler geçmişi değiştirmez, **ters kayıt** olarak
eklenir (append-only).

## Mimari

Katmanlar arası sınırlar ESLint ile zorlanır; UI doğrudan Supabase'i göremez:

```
domain   → src/utils/*              Saf hesap/iş kuralı. Yoğun test edilir.
data     → src/data/repositories/*  Tek Supabase teması. Result<T> döndürür.
app      → src/app/*                TanStack Query use-case hook'ları.
ui       → src/pages, components    "Aptal" sunum katmanı.
services → src/services/*           RPC sarmalayıcıları.
lib      → src/lib/*                supabase client, hata kaydı, harici istemciler.
```

**Teknoloji:** React 19 · TypeScript · Vite 7 · Tailwind CSS v4 · TanStack Query ·
React Router v8 · Supabase (Postgres + Auth + Edge Functions) · Google Gemini
(fiş/ekstre okuma + AI asistan, yalnız edge'de) · Vercel (+ Analytics) · PWA.

Uzak hata izleme servisi yoktur (Sentry 2026-08-19'da kaldırıldı): çökme ve
hatalar `AppErrorBoundary` + kendi `client_errors` tablosuyla, RLS altında
uygulama içinde izlenir.

## Kurulum

```bash
npm ci

npm run dev            # Üretim Supabase'ine bağlanır (.env.local gerekir)
npm run dev:local      # Yerel Supabase (docker) + Vite — üretime dokunmaz
npm run dev:local:stop # Yerel Supabase docker'ını kapatır
npm run db:seed:local  # Yerel DB'yi sıfırlar + demo veri yükler
```

1. Bir Supabase projesi oluştur (ya da yerel geliştirme için `npm run dev:local`).
2. `supabase/migrations/*` migration'larını CLI ile uygula.
3. `.env.example` dosyasını `.env.local` olarak kopyalayıp değerleri doldur:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

Yerel girişte demo kullanıcı: `t@t.com / password123` (önce `npm run db:seed:local`;
yalnız yerel docker'da geçerlidir).

Bir değişikliği "bitti" saymadan önce (CI kalite kapısının birebir yerel aynası —
lint + coverage'lı test + bağımlılık denetimi + build + bundle bütçesi + edge tip
kontrolü):

```bash
npm run verify
```

Uçtan uca duman testi için `npm run test:e2e` (Playwright) ayrıca koşulabilir.

Geliştirmede hızlı geri bildirim için `npm run test:changed`, dosya guard'larını
ve yereldeki `origin/main`'e göre değişiklikten etkilenen testleri çalıştırır.
Bu ref'i güncel tut. `verify` yerine geçmez: tam unit/coverage komutları ve CI,
tüm testleri ve Node dosya guard'larını (`npm run test:guards`) zorunlu çalıştırır.

## Deploy

Korumalı `main` dalına merge, üretim deploy'unu başlatır (GitHub Actions →
Vercel). Lint, coverage ve bağımlılık denetimi; tek production build ve staged
yüklemeyle paralel çalışır. Zorunlu **Lint and Build** kontrolü iki işin
sonucunu toplar. CLI/lint/TypeScript önbellekleri tekrar işi azaltır;
Lighthouse, PR build'i hazır olduğunda başlar.

Gerekli DB ve edge kontrolleri başarılı olmadan yayın yapılamaz; migration'dan
önce şifreli yedek alınır. Tüm gerekli kapılar geçince aynı staged artifact
canlıya alınır. Üretim `/login` smoke testi başarısızsa frontend otomatik geri
alınır. Her workflow süre raporu üretir. Ayrıntı:
[`docs/PIPELINE.md`](docs/PIPELINE.md).

Uygulama yüklemesi, cache tazeliği ve ölçülen gezinme iyileştirmeleri:
[`docs/APP_PERFORMANCE.md`](docs/APP_PERFORMANCE.md).

## Katkı & AI ajanları

Bu depo AI ajanlarıyla (Claude Code, Codex) çalışacak şekilde belgelenmiştir. Bir
oturuma başlarken önce [`docs/AI_CONTEXT_INDEX.md`](docs/AI_CONTEXT_INDEX.md) —
görev bazlı en kısa okuma rotasını ve konu→dosya tablosunu verir. Kanonik kurallar
[`CLAUDE.md`](CLAUDE.md)'de, domain + tablo + route haritası
[`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md)'de tutulur.

## Lisans

[MIT](LICENSE) © Enes Garip
