# CLAUDE.md

Bu dosya, bu depoda çalışan AI ajanları (Claude Code, Codex vb.) için kalıcı
bağlamdır. Amaç: temiz bir oturumun projenin kurallarını ve tuzaklarını sıfırdan
keşfetmek zorunda kalmaması.

**Bu dosya kanonik kural setidir.** Eşlik eden dosyalar:
`AGENTS.md` (Codex giriş noktası — bu dosyaya yönlendirir + 6 kritik kuralı yineler),
`docs/AI_CONTEXT_INDEX.md` (başındaki **Hızlı görev rotası** ve konu→dosya tablosu;
ilgili domain'e buradan geç),
`docs/PROJECT_CONTEXT.md` (domain + tablo + route haritası).

**Doküman güncel tutma kuralı:** Yaşayan dokümanlar kodla aynı commit'te güncel
kalır; "sonra bakarız" borcu açma. Özellikle `docs/BACKLOG.md`,
`docs/AI_CONTEXT_INDEX.md`, `docs/CARD_DEBT_TRANSITIONS.md`,
ve ilgili domain source-of-truth dokümanı,
değişen davranışı/önceliği aynı PR/commit içinde yansıtmalı. Yeni
`data/repositories/*` veya route sayfası (`*Page.tsx`/`*Hub.tsx`) eklediysen
`docs/AI_CONTEXT_INDEX.md`'in konu→dosya tablosuna satır ekle. Dosya
taşıdıysan/sildiysen docs'taki referansını güncelle. Bunu CI'da
`tests/guards/docs.guard.test.mjs` zorlar (kırık pointer + eksik harita = kırmızı).

## Proje

Türkçe kişisel finans PWA'sı. Tek kullanıcı (sahibi = geliştirici). Stack:
**React 19 + Vite 7 + TypeScript + TailwindCSS v4**, veri katmanı **Supabase**
(Postgres + Auth + Edge Functions), **TanStack Query**, **Vercel** üzerinde
yayında. Uzak hata izleme YOK (Sentry 2026-08-19'da kaldırıldı: DSN üretimde hiç
tanımlı değildi, yani rapor gitmiyordu — bkz. `src/components/AppErrorBoundary.tsx`).
Para birimi TL, dil Türkçe;
kullanıcıya yanıtlar Türkçe.

## Komutlar

```bash
npm run dev            # Vite (üretim Supabase'ine bağlanır — .env.local)
npm run dev:local      # Yerel Supabase başlat + Vite'ı ona bağla (üretime dokunmaz)
npm run dev:local:stop # Yerel Supabase docker'ı kapat
npm run verify         # "BİTTİ" KAPISI — CI kalite kontrollerinin yerel aynası
npm run lint           # ESLint (tüm repo)
npm run test:guards    # Node: encoding + kaynak pointer + repo/sayfa haritası
npm run test:unit      # Node guard'ları + tüm Vitest testleri
npm run test:changed   # Guard'lar + origin/main'e göre etkilenen Vitest testleri
npm run test:e2e       # Playwright smoke (CI'da çalışır)
npm run build          # TypeScript, Vite ve source map arşivini sırayla ölçer
npm run db:seed:local  # Yerel DB'yi sıfırla + seed.sql yükle (test kullanıcısı)
npm run db:reset:local # Yerel DB'yi sıfırla (seed YOK)
npm run db:lint:local  # supabase db lint
npm run db:audit:rls:local # RLS denetimi (her public tablo RLS açık + own-row policy mi; CI'da da koşar)
```

`dev:local` sonrası giriş: **t@t.com / password123** (önce `db:seed:local` çalıştır).
Bir değişikliği "bitti" saymadan önce: **`npm run verify`** — lint + coverage'lı
test + prod dependency audit + build + bundle bütçesi + (deno kuruluysa) edge tip
kontrolü. CI quality kapısının birebir aynası: eski üçlü (lint+test:unit+build)
coverage eşiğini, bundle bütçesini ve audit'i KOŞMUYORDU — "yerelde yeşil, CI'da
kırmızı" sürprizi iki kez yaşandı (PR-0 ve PR B bundle olayları).

`test:unit` ve `test:coverage` önce Node dosya guard'larını çalıştırır; CI ve
`verify` bunları atlayamaz. `test:changed` yalnız yerel hızlı geri bildirimdir:
coverage/toplu doğrulama yerine geçmez. `origin/main` ref'inin yerelde güncel
olması gerekir. Test izolasyonu ve coverage eşikleri korunur.

## Mimari katmanlar (sınır ESLint ile zorlanır)

```
domain  →  src/utils/*        Saf hesap/iş kuralları. Supabase görmez. Yoğun test edilir.
data    →  src/data/repositories/*   TEK Supabase teması. Result<T> döndürür.
app     →  src/app/*          TanStack Query use-case hook'ları (useFinanceSnapshot vb.).
ui      →  src/pages, src/components   "Aptal" sunum. Supabase görmez.
services→  src/services/*      RPC sarmalayıcıları (kasıtlı; doğrudan supabase çağırır).
lib     →  src/lib/*           supabase client, push client, harici istemciler.
```

**KURAL (ESLint `no-restricted-imports`, `eslint.config.js`):** `src/{pages,components,utils,hooks}`
içinden `lib/supabase` import etmek **HATA**. Veri erişimi yalnız `data/`, `services/`,
`lib/`, `auth/` katmanlarında. Yeni bir veri sorgusu gerekiyorsa repo'ya ekle, UI'dan çağırma.

`AnalysisPage`/`DashboardPage` aynı TanStack cache'ini (`useFinanceSnapshot`) paylaşır;
her sayfa süperseti kendi penceresine client-side daraltır.

## Para modeli — EN ÖNEMLİ KURAL

- Para **DB'de `numeric`** (kesin); float sorunu yalnız JS'te. Tüm para yuvarlama/
  karşılaştırması **`src/utils/money.ts`** üzerinden: `roundTL`, `equalsTL`,
  `greaterThanTL`, `toKurus`/`toTL`, `sumTL`. Çıplak `Math.round(x*100)/100` veya
  `+0.01` toleransı YAZMA — money.ts'i kullan.
- Ledger tabloları parayı **işaretli integer kuruş** (`amount_kurus bigint`) tutar.
- **Faz C dönüşümü TAMAMLANDI** (BACKLOG P0 kaydı): `financeSummary` toplama
  katmanı `sumTL`/`diffTL`'ye taşındı, `clampCardBreakdown` içerde kuruşla
  çalışır; repo/servis katmanları zaten temizdi. Kalan çıplak
  `Math.round(x*100)/100` noktaları (fire, realValue, marketRates, goldLedger,
  goalTargetAnchor birim gösterimi) BİLİNÇLİ para-dışıdır (oran/miktar/görsel
  hassasiyet) ve yerinde yorumludur — money.ts'e yönlendirme.

## Ledger & trigger invariant'ları (event-sourcing deseni)

Dört büyük para rakamı ya olaylardan türetilir ya da yazma anında trigger ile korunur,
böylece tutarsızlık matematiksel olarak imkânsız:

- **Kart borcu** → `card_ledger` (append-only). `cards` üzerindeki AFTER trigger
  (`record_card_debt_event`) her `debt_amount` değişimini opening/debit/credit olayına
  çevirir. Borç = olayların toplamı (projeksiyon, `src/utils/cardLedger.ts`).
  Trigger ayrıca **kova deltalarını** (`statement_delta_kurus`, `current_delta_kurus`,
  `provision_delta_kurus`) kaydeder — borç kırılımı da event'lerden türetilebilir
  (`projectCardSplit`). `reclass` kind'ı borç değişmeden kova kaymasını yakalar
  (ekstre kesimi gibi). Eski event'lerde delta NULL'dur; `complete` flag bunu yönetir.
- **Banka bakiyesi** → `account_ledger` (aynı desen, `record_account_balance_event`).
- **Kart borç kırılımı** → BEFORE trigger `clamp_card_breakdown` (split ≤ debt garanti).
- **Kredi özeti** → `loan_installments` AFTER trigger `sync_loan_summary` (özet = ödenmemiş
  taksit projeksiyonu).

Her SQL trigger'ın bir **saf TS ikizi** vardır (örn. `clampCardBreakdown`,
`projectLoanSummary` financeSummary.ts'te) → DataHealth bunu DRY kullanır + test edilir.

Düzeltme = **ters kayıt** (append-only history bozulmaz). GUC ile yönlendirilir:
`app.ledger_suppress` (recompute'un çift saymasını önler), `app.ledger_kind`/`app.ledger_note`.
İlgili RPC'ler: `recompute_*_from_ledger`, `post_*_correction` (security INVOKER + ownership).

## Deploy hattı (otomatik)

`main`'e **push = üretim deploy** (`.github/workflows/deploy.yml`):
1. **Classify + paralel kontrol/build** — son başarılı main yayınıyla farkı sınıflar; lint + coverage + production dependency audit eşzamanlı başlar; `Lint and Build` iki kalite sonucunu zorunlu başarıyla toplar
2. **Tek artifact** — frontend değiştiyse production env'i çek, bir kez `vercel build --prod` ile build et, bundle bütçesini doğrula, `.vercel/output/static` üzerinde Chrome ile giriş formunu aç ve `--prebuilt --skip-domain` ile staged yükle. Yalnız test ve belge değiştiğinde yer tutucu env ile kalite build'i çalışır.
3. **Paralel DB/edge check + backup** — DB değiştiyse yerel gerçek Postgres kontrolü ve seed ile girişten Özet'e kadar tarayıcı kontrolü; migration varsa şifreli yedek; edge tipi üretime herhangi bir yazmadan önce doğrulanır
4. **Supabase release** — yalnız migration değiştiyse `db push`; edge seçimi sınıflandırmanın yayımladığı son başarılı yayın tabanını kullanır
5. **Vercel promote + smoke** — resmi scoped API ile aynı staged build'i canlıya al; canlı alan adındaki Chrome giriş kontrolü başarısızsa önceki production deployment'a otomatik rollback yap

Gerekli bir DB/yedek/edge/release işi `failure`, `cancelled` veya beklenmedik
`skipped` ise yayın durur. CI ve deploy, eşleşen temiz `node_modules` cache'ini
kullanır ve cache yoksa `npm ci` çalıştırır. Lint içerik tabanlı cache kullanır; TypeScript cache'i
ayrı, Vercel CLI `54.9.1` paket cache'i ortam dosyalarından ayrıdır. `VERCEL_TOKEN`
yalnız ilgili adımlarda env üzerinden verilir. Her workflow sonunda salt okunur
`scripts/report-workflow-timings.mjs` iş/adım süreleri ve geçmiş ortalamayı raporlar.

Vercel Git auto-deploy'u `vercel.json` ile `main` için kapalıdır; production'ı
yalnız workflow'daki prebuilt staged deploy + scoped API promotion yönetir (çift deploy YAPMA).

CI (`ci.yml`): PR ve `develop` push'larında `Lint and Build` (required) paralel
checks/build sonuçlarını toplar. Lighthouse build artifact'ını hazır olduğunda
devralır; lint/coverage bitmesini beklemez. Playwright,
Lighthouse ve Supabase kontrolleri yalnız ilgili dosya alanı değiştiyse çalışır.
Gece Lighthouse denetimi 3 koşu, PR hızlı denetimi 1 koşudur. Lighthouse runner'da
hazır Chrome'u headless kullanır. Route seviyesindeki giriş animasyonu ilk karede
içeriği boyanabilir tutar; tüm sayfayı `opacity:0` ile başlatma, audit sekmesi
arka planda kaldığında `NO_FCP` üretir. LHCI 0.15.1'e sabitlenir; PR/gece ölçümü
komut seviyesinde 180/420 saniye, job ise 10 dakika ile sınırlıdır. TERM sonrasında
15 saniyede kapanmayan süreç KILL ile temizlenir; job timeout'u tüm workflow'u
iptal edemez.
**lhci paketi ölçüm penceresinin DIŞINDA indirilir** (`Prefetch Lighthouse CI` +
`~/.npm/_npx` cache'i, sürüm `LHCI_VERSION` job env'inde tek yerde). İlk exit 124
kaynağı indirme gecikmesiydi; sonraki runner Chrome 150 koşularında gerçek neden
tüm rotayı ilk karede görünmez yapan page transition'dı. Bunları skor hatası sanıp
kovalama; önce rapor üretilip üretilmediğini kontrol et.
Playwright smoke kümesi dört runner'a bölünür ve her parça kendi raporunu yükler.
Tarayıcı package-lock
sürümünden kurulur ve browser cache'i kullanır; sabit sürümlü Playwright docker
imajı KULLANMA — Dependabot paket sürümünü yükselttiğinde imaj geride kalıp CI'ı kırıyor.
Dependabot rutin version-update'larda yalnız patch/minor PR açar, bunları gruplar
ve CI yeşilse otomatik squash-merge eder. Security update'lar bu SemVer filtresinden
muaf kalır; major güvenlik yükseltmesi açılırsa kırılma riski nedeniyle elde incelenir.
Günlük şifreli DB yedeği cron'u var (`db-backup.yml`).

## İş akışı (kullanıcı tercihi)

1. **Plan önce.** Kullanıcı koddan önce planı birlikte kararlaştırmayı sever.
2. Migration/trigger değişikliğini **lokal docker'da gerçek Postgres'te doğrula**
   (`npm run db:seed:local`, `docker exec ... psql`), saf util'leri Vitest ile test et.
3. `npm run verify` ve gereken yerel DB doğrulaması geçince çalışma dalında
   commit ve push yapılabilir. Kullanıcı `main` güncellemesini açıkça istediğinde
   PR üzerinden ilerle. `main` güncellemesi üretim deploy'unu başlatır.
4. **Commit öncesi docs güncellemesi:** Kod değişikliğini commit etmeden önce
   `docs/BACKLOG.md` (tamamlanan/ilerleyen maddeyi işaretle) ve
   `docs/AI_CONTEXT_INDEX.md` (yeni/taşınan/silinen dosyayı konu→dosya tablosuna yansıt)
   güncelle. Böylece her commit sonrası docs tutarlı kalır.
5. Commit mesajları Türkçe + faz/madde etiketli (örn. "Faz 5: ...").

## Gotcha'lar (tekrarlamamak için)

- **Migration timestamp'i benzersiz OLMALI** (`schema_migrations` PK = timestamp).
  Çakışma `db reset`'i 23505 ile patlatır. Yeni dosyada `git log`'a da bak — bir
  spawn/chip oturumu aynı işi yapmış olabilir.
- **tr-TR locale lowercase tuzağı:** keyword eşleştirmede `toLocaleLowerCase('tr-TR')`
  büyük I'yı noktasız ı'ya katlar → MIGROS/BIM gibi BÜYÜK satıcılar eşleşmez. Önce
  `[Iİ]→i` map'le (bkz. `normalizeDescription`).
- **Supabase CLI `-p`/`--password` flag'i pooler SASL auth'unu bozar** → bunun yerine
  `SUPABASE_DB_PASSWORD` env var kullan.
- **Elle eklenen `auth.users`:** confirmation_token/recovery_token/email_change* NULL
  kalırsa login "Database error querying schema" verir → boş string'e çek (bkz. seed.sql).
- **`gen_salt('bf')` varsayılanı cost 6** üretir; güncel GoTrue bunu reddedip
  "Invalid login credentials" der (DB'de hash doğru doğrulanıyor olsa bile).
  Seed'de cost'u açıkça ver: `gen_salt('bf', 10)`.
- **Yeni tablo migration'ı `grant` içermeli.** Üretimde arayüzden açılan tablolar
  yetkili gelir ama migration'lardan kurulan ortam (yerel docker, kurtarma)
  gelmez → `npm run db:audit:grants:local` CI'da bunu kırar.
- **Uzak hata izleme yok.** Sentry 2026-08-19'da kaldırıldı; `VITE_SENTRY_DSN`
  üretimde boştu, yani hiçbir zaman rapor göndermiyordu. Çökme yakalama
  `AppErrorBoundary` ile yerelde sürüyor, teşhis için Supabase fonksiyon logları
  ve Vercel logları kullanılır. Geri getirilecekse hem DSN hem CSP satırı gerekir.
- **Bundle bütçesi yerel/CI farkı:** CI `vercel build` GERÇEK Supabase URL +
  anon key (JWT) ile derler; örnek env'li yerel build `index.js`'i ~0,3 kB gzip
  düşük ölçer. Yerelde bütçeye 0,5 kB'tan yakınsan CI'da kırmızı say. Entry
  ayrıca Rollup `experimentalMinChunkSize`'ın cüce paylaşımlı chunk'ları
  katladığı yerdir — yeni sayfa importer kümesini değiştirince entry'ye statik
  erişilmeyen util'ler girebilir (2026-09-09 olayı, `docs/BACKLOG.md`). Bunları
  `manualChunks` ile pinlemek çözmez (bağımlılıklar da taşınır, entry chunk'ı
  modulepreload eder); gerçek artışsa bütçeyi CI ölçümü + %10 yap.
- **timestamptz'i `formatDate`'e verme** (date-only bekler) → `.slice(0,10)`.
- ~~Export silme tests/e2e tuzağı~~ KAPANDI (M2, 2026-08-26): `tsconfig.e2e.json`
  artık `tsc -b` referanslarında — `tests/e2e/*.spec.ts` + playwright/vitest
  config'leri her `npm run build`'de tip-denetlenir; silinen export yerelde
  saniyeler içinde patlar, PR-sonrası Playwright sürprizi kalmadı. (Kapı ilk
  koşusunda üç spec fixture'ında gerçek şema drift'i yakaladı.)
- Edge fonksiyonları `supabase/functions/_shared/edge.ts` ortak modülünü kullanır
  (CORS, timeout'lu fetch).
