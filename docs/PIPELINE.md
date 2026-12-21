# Development and Deploy Pipeline

[İsteğe bağlı ajan akışı](DEVELOPMENT_AGENT.md) yayın zincirinden bağımsızdır. GitHub issues opened olayında yalnız depo sahibinin sabit şablonu kabul edilir. Doğrulanmış çıktı ayrı bir yamadır.

Günlük 02.00 UTC ve doğrudan elle başlatılan Database Backup işinde şifreli arşiv yüklendikten sonra GPG okuması ve pg_dump kapanış satırı kontrol edilir. Bu adım tam geri yükleme tatbikatının yerini tutmaz. Ardından `scripts/financial-integrity.sql` 60 saniye sınırıyla salt okunur tek sorguda hesap bakiyesi ve kart borcunu ilgili defterlerin kuruş toplamıyla karşılaştırır. Mükerrer veya geçersiz taksit numarası, kopuk harcama bağlantısı ve iptal sonrası bekleyen taksit de denetlenir. Bulgu GitHub Actions işini hata durumuna getirir. Günlükte bulgu türü görünür, finansal değer veya kullanıcı kimliği yazılmaz. Üretim yayınının çağırdığı migration öncesi yedek bu ek kontrolü çalıştırmaz.

> Kanonik özet `CLAUDE.md`'de. Bu dosya CI/deploy detayını tutar.

28 Kasım: UI/edge ortak `trackingRules.ts` değişiklikleri de frontend kalite
ve yayın kapsamına girer. Yerel auth smoke, gerçek giriş/snapshot sonrasında
takip checkpoint'ini ve incelemenin PostgreSQL'den yenilemeyle geri gelmesini
doğrular. Yeni bildirimler mevcut main deploy + DB/edge kapılarını kullanır.

4 Kasım otomasyon düzeltmeleri: `docs/AUTOMATION_FIXES_2026-11-04.md`.
DB backup workflow'u `scripts/backup-schemas.txt` manifestiyle
public/auth/storage/private/extensions içerir; owner/ACL sıyırmaz ve şifreli
artifact'ı 30 gün tutar. En yeni 5 adede prune kaldırıldı. Restore için uyumlu
managed roller/extensions ve owner/default ACL'leri uygulayabilen yönetici
rolü gerekir; boş genel Postgres'e sıradan kullanıcıyla tek komut vaat edilmez.
`npm run db:test:backup` gerçek yerel dump/restore + işlem makbuzu/no-op,
yeni ödeme ve yetki testi; `npm run db:test:notifications` üç paralel worker
tek claim testidir. İkisi de CI/production database kapısında, SQL suite sonrası.
Restore admin bağlantısı için yalnız yerel test container'ının kendi
`POSTGRES_PASSWORD` değeri container içinde kullanılır; üretim sırrı gerekmez.

Release migration ve edge deploy ardından `scripts/configure-push-scheduler.mjs`
ile DB cron'u 15 dakikaya kurar. Mevcut proje ref/access token/anon key/cron secret
env'leri kullanılır; cron secret edge ile aynı olmalıdır. Secret Vault'ta,
pg_net HTTP kuyruğunda yalnız 120 saniyelik HMAC vardır. GitHub push workflow'u
manuel fallback'tir; tüm çağrılar cihaz/olay SQL claim'iyle tekilleşir.
Yayın job'u yapılandırma hatasında başarılı sayılmaz. Yerel doğrulama aşamasında üretim cron/Vault/edge'i değiştirilmedi.
Aktivasyon ve ilk koşu kanıtı [PR #285](https://github.com/enesgarip/financeproject/pull/285) yayınının parçasıdır. Kurulum kodu değişimi edge release olarak sınıflanır.

20 Ekim yayın kontrolü eki: CI `supabase` ve production `database_check`
işleri `SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io` kullanır. ECR indirme kotası
iki koşuda DB başlamadan hata verdi; resmi GHCR aynası aynı PostgreSQL
`17.6.1.106` amd64 digest'iyle doğrulandı. CLI sürümü ve SQL testleri korunur.

20 Ekim teşhis eki: Vite hidden source map üretir; `npm run build` sonunda
`scripts/archive-source-maps.mjs` bunları public dist'ten çıkarır. Production
staged yüklemesinden önce dist/Vercel static alanında map olmadığı doğrulanır;
`client-error-maps-<GITHUB_SHA>` Actions artifact'ı 90 gün tutulur. Manifest
bundle SHA-256 taşır. İnceleme: `docs/CLIENT_ERROR_DIAGNOSTICS.md`.

## Goal

23 Kasım paket ölçümü: hesap/kart limit özeti ve görev akışı PR #307 CI
koşusunda toplam JS gzip 1060,3 kB oldu (run `45153947216`). Gerçek özellik
artışında kanonik ölçüm + %10 kuralıyla toplam tavan 1167 kB'ye güncellendi.
`scripts/check-bundle-size.mjs` entry/vendor sınırlarını ayrıca denetler.

Gerçek akış: **`main` güncellemesi = üretim deploy.** `main` korumalıdır; değişiklik
PR üzerinden merge edilir ve production release bu merge push'uyla başlar.

1. `codex/...` veya `feature/...` dalında çalış
2. yerel kalite kontrolü: `npm run verify`
3. migration/trigger değiştiyse yerel Postgres'te doğrula (`npm run db:seed:local`)
4. commit (Türkçe + faz/madde etiketli)
5. PR aç, CI yeşilken `main`'e merge et → `deploy.yml` otomatik çalışır

PR akışı (feature branch → PR → CI → merge) zorunludur; `ci.yml` PR'larda ve
`develop` push'larında koşar. Feature/codex dallarında push + PR çift CI
oluşmaması için branch push tetikleyicisi yoktur.

## Local Commands

- `npm run verify` — lint + coverage + audit + build + bundle + varsa Deno
- `npm run test:guards` — doğrudan Node ile encoding ve kaynak/doküman haritası
- `npm run test:unit` — önce guard'lar, sonra tüm Vitest testleri
- `npm run test:changed` — önce guard'lar, sonra `origin/main`'e göre etkilenen testler
- `npm run lint`
- `npm run build`
- `npm run test:e2e`
- `npm run ci:local`
- `npm run db:seed:local` (reapply migrations + seed in local Supabase)
- `npm run db:test:all` — **kanonik SQL test komutu:** `supabase/tests/*.sql`'in
  tamamını sırayla koşar (`scripts/run-db-tests.mjs`, Windows uyumlu). CI de aynı
  kümeyi döngüyle koşar; `supabase/tests/` altına eklenen her `.sql` otomatik
  kapsanır — tek tek script/CI adımı bağlama kuralı kalktı (S4). Aşağıdaki
  `db:test:*` script'leri tek dosyayı izole koşmak için duruyor.
- `npm run db:test:catchup` (maintenance catch-up regression)
- `npm run db:test:provision` (provision/debt separation transitions)
- `npm run db:test:card-expense-idempotency` (source-event retry no-ops for card expenses)
- `npm run db:test:sms-account-idempotency` (SMS account movement retry no-ops)
- `npm run db:test:sms-card-reconciliation` (SMS card payment reconciliation matching)
- `npm run db:test:statement-import` (statement import installment scope/rebuild)
- `npm run db:test:card-allocation` (guarded child allocation security)
- `npm run db:test:card-bank-snapshot` (bank total-only reconciliation, exact
  paid-statement child allocation, ledger bucket preservation, and subsequent
  full current-period payment)
- `npm run db:test:legacy-current-payment` (exact pre-cycle historical allocation,
  no duplicate cash movement, full current-period payment, and ambiguous rollback)
- `npm run db:test:data-health-safe-repairs` (transaction, idempotency, audit RLS,
  and ledger-write boundary regression)
- `npm run db:test:data-health-acknowledgements` (auth-bound write RPCs, own-row
  visibility, direct-write denial, and cross-user clear isolation)
- `npm run db:test:reset` (full user finance data reset)
- `npm run db:test:expense-contexts-cars` (gider bağlamı/araç own-row RLS,
  kart annotation ownership ve manuel raporlama satırları)
- `npm run db:test:asset-trade` (proportional asset value on buy/sell)
- `npm run db:test:partial-debt` (partial personal debt payment and statement
  due-day collision)
- `npm run db:test:provision-context` (partial provision posting keeps `context_id`)
- `npm run db:test:composite-goal` (composite savings-goal totals derived from
  components)

## Optional Docker Parity

- `npm run docker:build`
- `npm run docker:preview`

Docker is intentionally optional for day-to-day coding. It is included for clean local preview/build verification, while Playwright runs directly on the host locally and inside GitHub Actions in CI.

## Test geri bildirimi ve tam kapı

Kaynak encoding/pointer/repository-sayfa haritası guard'ları `tests/guards`
altındadır. `scripts/run-guards.mjs` yeni `.test.mjs` dosyalarını otomatik
kapsar; zorunlu docs/encoding dosyalarından biri eksikse hata verir. Node 24'ün
yerleşik test runner'ı dosyaları doğrudan okur; yüzlerce
dosya Vite `?raw` modülüne dönüştürülmez. Önceki dört guard testi ve tarama
alanları korunur. `test:unit` ve `test:coverage` önce `test:guards` çalıştırır;
`verify`, CI/deploy quality ve `ci:local` bu kapıyı devralır.

Geliştirirken `npm run test:changed`, yereldeki `origin/main` ile farktan
etkilenen Vitest testlerini çalıştırır; staged/unstaged değişiklikler de dahil
edilir. İlgili test yoksa başarılı çıkar, fakat Node guard'ları her zaman
koşar. `origin/main` ref'ini güncel tut. Alternatif taban için doğrudan
`npx vitest run --changed=HEAD~1` kullanılabilir.

Bu hızlı komut coverage, dinamik bağımlılıkların tamamı, E2E veya SQL kontrolü
iddiası taşımaz; işi kapatırken `npm run verify` zorunludur. CI tam test
kümesini koşmaya devam eder. Worker/izolasyon, property-test tekrar sayıları ve
coverage eşikleri düşürülmedi. Saf veri sağlığı testi boş veri nesnesini
`DataHealth.logic.ts` üzerinden aldığı için actions/repo/Supabase zincirini yüklemez.
Vite, üretilen `coverage/`, `playwright-report/` ve `test-results/` dizinlerini
izlemez. Yerelde coverage raporu yazılırken açık Playwright sayfası yenilenmez.

Ekran taraması `tests/e2e/layout-viewport.spec.ts` içinde 19 rotayı 320, 390
ve 1280 px görünümlerde kontrol eder. Test dört rota grubuna ayrılır. Her
rotada görünen içeriği ve yazı tiplerinin hazır olmasını bekler. Örneğin
`npm run test:e2e -- tests/e2e/layout-viewport.spec.ts -g "planlama"` yalnız
planlama grubunu çalıştırır. Tarama ve akış testleri aynı sentetik oturum ve
veri örneklerini `tests/e2e/audit-fixtures.ts` üzerinden kullanır.

16 Ekim yerel ölçümü (4 worker, iki koşu): Vitest ortalaması 8,96 → 8,37 sn;
doğrudan Node guard + Vitest toplamı 9,54 → 9,26 sn (npm/launcher ek yükü hariç).
Bu küçük kazanç GitHub runner'ında henüz ölçülmedi. Etkilenen test komutu bu
pakette 135 testi 0,72 sn'de koştu; her değişiklikte aynı süre/test sayısı
beklenmez. Guard'lar ayrıca yaklaşık 0,3 sn sürer. Doğrulama/ölçüm kaydı:
`docs/BACKLOG.md` 16 Ekim test hızlandırması maddesi.

## GitHub Actions

## CI workflow

File: `.github/workflows/ci.yml`

Runs on PRs, `develop` pushes, manual dispatch, and a nightly Lighthouse
schedule. `main` quality/release gates live in `deploy.yml`, so the same commit
does not run the quality suite twice.

Checks:

- lint
- production dependency audit (`npm audit --omit=dev`)
- build
- bundle size budget
- Lighthouse performance/accessibility/best-practices budget (frontend paths)
- Playwright smoke test (frontend paths)
- Supabase local migration reset + lint, ardından **`supabase/tests/*.sql`'in
  tamamı tek döngüyle** (database paths) — RLS/grant denetimleri ve tüm finansal
  SQL regresyonları dahil. Yeni eklenen her test dosyası CI'da otomatik koşar.

16 Ekim 2026 itibarıyla `checks` (lint + coverage + audit) ve `build`
(TypeScript + Vite + bundle bütçesi + `dist` artifact'ı) paralel çalışır.
Branch protection ve Dependabot'un beklediği **Lint and Build** adı `quality`
toplama işinde korunur; alt işlerden biri başarı dışında sonuç verirse kapı
geçmez. Lighthouse yalnız `build` + değişiklik sınıflamasını bekler; quality
sonucunu beklemeden aynı commit'in `dist` çıktısını ölçer. Lighthouse mevcut
bilgilendirici (`continue-on-error`) konumunu korur. Gece koşusunda checks,
build ve quality atlanır; Lighthouse kendi tek build'ini yapar.

CI ve üretim derlemesinde `PARALLEL_BUILD=1` ile TypeScript ve Vite birlikte
başlar. TypeScript projeleri `noEmit` kullanır. İkisi de başarılı olunca
kaynak haritaları arşivlenir. Yerel varsayılan sıralıdır. Küçük arayüz
değişiklikleri de tüm tarayıcı ve finans testlerinden geçer.

Lint `--cache-strategy content` kullanır: checkout dosya zamanını değiştirse
de içerik aynıysa önbellek geçerlidir. Lint cache anahtarı lockfile + ESLint
config'e; ayrı TypeScript cache'i lockfile + tsconfig'e bağlıdır. PR cache'leri
GitHub'ın dal/ref sınırlarını korur; production için PR artifact'ı veya
production env içeren `.vercel` dizini cache'lenmez.

CI ve deploy'un ortak `.github/actions/setup-dependencies/action.yml` adımı
işletim sistemi sürümü, mimari, kesin Node sürümü ve npm girdileri eşleştiğinde
kurulu `node_modules` ağacını geri yükler. Yalnızca eşleşme yoksa npm indirme önbelleği aranır ve
`npm ci --no-audit --no-fund` çalışır. Güvenlik kapısı ayrı
`npm audit --omit=dev --audit-level=high` adımıdır ve cache isabetinde de koşar.
Kalite işi kurulumu lint/build öncesi kaydeder. Build, Lighthouse ve Playwright
aynı girdilerle cache'i okur. Lint ve TypeScript çıktı cache'leri ayrı tutulur.

Lighthouse CI, GitHub status sonucunu yazabilsin diye job-scoped GitHub Actions
token'ını `LHCI_GITHUB_TOKEN` olarak alır. Bu, "GitHub token not set" uyarısını
ayrı bir personal access token oluşturmadan giderir; detaylı HTML raporu yine
`.lighthouseci` içinden `lighthouse-report` artifact'i olarak yüklenir. Klasör
gizli olduğu için upload adımı `include-hidden-files: true` kullanır ve rapor
yoksa hata verir; yeşil Lighthouse job'ı kanıtsız kalamaz.

Lighthouse budget, CI placeholder Supabase değerleriyle oturum açmadan çalışan
`/login` rotasını ölçer. PR/değişiklik geri bildirimi tek ölçüm kullanır; gece
01:30 UTC denetimi üç ölçüm kullanır. Job'ın 10 dakika sınırı yanında PR LHCI
komutu 180 saniyelik süreç sınırına sahiptir; tarayıcı kilitlenirse
`continue-on-error` bunu normal bir bilgilendirici job hatası olarak yutar ve job
timeout'u tüm workflow'u `cancelled` yapamaz. Gece denetiminin süreç sınırı 420
saniyedir. TERM sonrasında 15 saniye içinde kapanmayan süreç KILL ile temizlenir.
LHCI 0.15.1, runner'ın ilerleyen Chrome sürümünü eski 0.14.0 motoruna bağlamamak
için açıkça sabitlenmiştir. Route giriş animasyonu içerikten bağımsız yalnız
konum geçişi yapar; bütün sayfayı ilk karede `opacity:0` ile gizleme. Audit
sekmesi arka planda kaldığında animasyon ilerlemeyip çalışan login formu için
`NO_FCP` üretmişti. LHCI, build çıktısını kendi random portlu statik sunucusu yerine
`npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` ile açar.
Lighthouse, ayrı Playwright tarayıcısı indirmek yerine GitHub runner'da hazır
Chrome'u headless kullanır; bu hem browser kurulumunu kaldırır hem de
LHCI/Playwright Chromium kilitlenmesini önler. Playwright smoke aynı test
kümesini `fullyParallel` ile dört runner'a dağıtır. Her grup kendi raporunu
yükler. Grup sayısı matristen gelir. Chromium headless shell önbelleği
Playwright sürümü, mimari ve işletim sistemine bağlıdır. Kurucu eksik dosyaları
indirir. Tarayıcı açılamazsa sistem paketleri kurulur ve açılış tekrar sınanır.
İkinci deneme de başarısız olursa iş durur. Sabit `mcr.microsoft.com/playwright:vX-noble` imajını
geri getirme: Dependabot paket sürümünü yükselttiğinde imaj geride kalıp CI'ı
günlerce kırmızı bırakmıştı (2026-06-22..07-02).
GitHub runner'da Lighthouse `provided` throttling ve daha uzun FCP/load bekleme
limiti kullanır; bu job'ın amacı üretim metriklerini birebir simüle etmekten çok
CI'da bariz performans/accessibility/best-practices regresyonlarını yakalamaktır.

## Deploy workflow

File: `.github/workflows/deploy.yml`

Runs on push to `main` or manual dispatch.

Order/parallel graph:

1. **Classify and start quality checks** — compare the current tree to the latest
   successful production run on `main` while lint, coverage and dependency audit start.
   This includes pending paths from failed or superseded runs. A manual dispatch
   or an empty release history opens all release gates.
2. **Build and stage** — once classification finishes, run the production-env
   build when frontend paths changed. Run the login test in runner Chrome
   against `.vercel/output/static` via Vite preview before uploading that output.
   This checks the candidate bytes locally and needs no access to the protected
   Vercel deployment URL.
   `verify` retains the **Lint and Build** name and requires both jobs to succeed.
   Production build/staging runs only on `main`, including manual dispatch.
   A change confined to tests (including `src/**/*.test.ts` and
   `src/**/*.test.tsx`) and docs uses the quality build with placeholder env.
3. **Parallel database/edge checks + backup** — when database paths changed,
   start a fresh local Supabase, apply seed, run lint and the SQL suite, then
   verify login, the seeded snapshot RPC response and the rendered Özet in
   Chrome. The demo login requires loopback app and API URLs. Edge type-check
   completes before any production write, and migrations require an encrypted
   backup.
4. **Supabase release** — after quality and all required DB/backup/edge gates,
   dry-run/push only when migrations changed. Select changed edge functions
   using the same base SHA emitted by classification. Shared code, scheduler
   changes and full releases with an empty base redeploy all functions.
5. **Promote + smoke** — after required Supabase work, use Vercel's team-scoped
   promotion API, then use the same Chrome test on the canonical domain. It
   checks the signed-out redirect and direct `/login` reload, including the
   rendered form. After three failed attempts, restore the previous Vercel
   deployment when one exists.

Optional jobs may be skipped only when their corresponding change flag is
false. A failed, cancelled or unexpectedly skipped required job blocks release
and promotion. Promotion directly checks DB/backup/edge results too: a skipped
Supabase release must never hide an upstream DB failure. Regression coverage:
`src/utils/pipeline.guard.test.ts` evaluates the actual workflow expressions
for frontend-only, DB-test-only, migration, edge, combined and docs-only releases.

Vercel CLI `54.9.1` is cached under the runner temporary directory by OS,
architecture, Node major and exact CLI version. Only its installed packages
are cached; pulled env files and `.vercel/output` are excluded. The token is
scoped to pull/build/upload and promotion steps. The Chrome tests use the
runner's installed browser. The production smoke subprocess runs without
`VERCEL_TOKEN`, credentials, third-party requests or Playwright traces.

### Süre ölçümü ve hedef

`npm run build`, TypeScript, Vite ve kaynak haritası arşivleme sürelerini
`[build]` satırlarında ayrı yazar. Production `vercel build` logunda bu
satırlar aynı artifact'ın üretim aşamalarını gösterir.

Her iki workflow'un sonundaki **Workflow Timings**, GitHub Actions API'sini salt
okunur çağırır ve job summary'ye iş/adım süreleri ile aynı dal/tetikleyicinin
önceki en fazla 15 başarılı koşusunun ortalama/aralığını yazar. Raporlama
hatası kalite veya release sonucunu değiştirmez. Toplam süre rapor anına kadar
ölçülür; son raporlama işinin tamamlanmasını içermez.

16 Ekim 2026 başlangıç ölçümü: son 15 production koşusu ortalama **125,7 sn**,
aralık **94–153 sn**. [Örnek son koşu](https://github.com/enesgarip/financeproject/actions/runs/38912781873):
lint 20 sn, coverage 24 sn, build 23 sn, CLI kurulumu 11 sn, staged upload 7 sn.
İlk hedef sıcak cache ile frontend release'inde yaklaşık 90 sn'dir; doğrulanmış
sonuç değildir. Önce/sonra aynı değişiklik türünü ve cache isabetini karşılaştır;
migration'lı release'leri frontend-only koşularla aynı hedefe göre değerlendirme.
Paralellik daha fazla runner başlangıcı gerektirir; kazancı gerçek koşularda ölç.

9 Kasım 2026 karşılaştırma tabanı, önceki 15 başarılı `main` push koşusunun
workflow toplamıdır. Yalnız frontend değişen 7 koşuda medyan **107 sn**,
migration içeren 8 koşuda **163 sn**. npm indirme cache'inin isabet ettiği
frontend örneğinde iki `npm ci` adımı 39 ve 44 sn, üretim derlemesi 20 sn
sürdü. [Frontend yayın koşusu](https://github.com/enesgarip/financeproject/actions/runs/42379095886)

Denetim PR'ında tek Playwright işi 180 sn, test adımı 143 sn sürdü. Yeni
koşularda cache isabetini, en yavaş Playwright parçasını ve toplam runner
süresini ayrı kaydet. [Denetim PR koşusu](https://github.com/enesgarip/financeproject/actions/runs/42532292045)

The path-aware database check in both `ci.yml` and `deploy.yml` runs the ENTIRE
`supabase/tests/*.sql` suite in a single loop step after a clean migration
reset (S4 fix, denetim 2026-08-12). Adding a new `.sql` file under
`supabase/tests/` is sufficient — it is picked up automatically by CI, the
deploy DB check, and `npm run db:test:all`; no per-file wiring is needed.

`vercel.json` disables Vercel Git auto-deploy for `main`. The deploy hook is no
longer used. The workflow uses one verified prebuilt artifact and does not
install Vercel CLI again for promotion. This prevents duplicate production
builds and keeps new frontend code off production until its database contract
is ready. Non-production branches keep Vercel Git preview deployments.

Ek otomasyon:
- `ci.yml`: PR/develop Lint+Build (required); path-aware Lighthouse, Playwright,
  and Supabase checks; nightly three-run Lighthouse audit.
- Dependabot routine version-update'larda yalnız patch/minor PR açar, ekosistem
  bazında gruplar ve required CI yeşilse otomatik squash-merge eder. Version major
  PR'ları üretilmez; security update'lar SemVer filtresinden muaftır ve major
  güvenlik yükseltmeleri manuel incelemeye kalır.
- Günlük şifreli DB yedeği cron'u (`db-backup.yml`).
- Günlük Web Push gönderici cron'u (`push-notify.yml`): 04:00 UTC / 07:00 TR, `push-notify` edge fonksiyonunu `x-cron-secret` (PUSH_CRON_SECRET; fonksiyonda timing-safe kıyas) + publishable apikey ile invoke eder — service-role anahtarı bu workflow'dan emekli (muh. turu ③; sızıntı yüzeyi "tüm RLS'i aş"tan "cron'u tetikle"ye indi). Tarihli araç bakım/yenileme işleri için 7 gün kala aday üretir ve `cars_enabled` tercihini uygular.
  - Aynı edge function, ayar ekranındaki "test bildirimi gönder" için authenticated user JWT ile yalnızca o kullanıcının kendi endpoint'ine tek test payload'u yollar. Cron yolunda aday varsa ve tüm teslim denemeleri başarısız olursa workflow kırmızıya dönebilir.

## Required GitHub Secrets

## App / build

These are already needed by the frontend runtime:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Note: CI smoke tests use safe placeholder values because they only verify unauthenticated routing and login form rendering.

## CI reporting

- No extra Lighthouse secret is required. `.github/workflows/ci.yml` maps the
  built-in `github.token` to `LHCI_GITHUB_TOKEN` for the Lighthouse status
  check, with job-scoped `statuses: write` permission.

## Production migration

- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_PASSWORD`

`SUPABASE_ACCESS_TOKEN` is used by the CLI for authenticated project operations.

## Production deploy

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

The workflow pins Vercel CLI `54.9.1`, creates one production-env build, uploads
it as an unaliased prebuilt deployment, and uses the official project promotion
and rollback APIs after the release gates pass.

## Push notification sender

- `PUSH_CRON_SECRET` (GitHub Actions secret + Supabase edge secret — aynı değer; only for `.github/workflows/push-notify.yml`)
- `SUPABASE_ANON_KEY` (GitHub Actions secret; publishable/public değer — cron çağrısının apikey/Authorization başlıkları)
- ~~`SUPABASE_SERVICE_ROLE_KEY`~~ EMEKLİ (muh. turu ③): hiçbir workflow artık kullanmıyor; GitHub secrets'tan SİLİNEBİLİR (fonksiyonlar service-role'ü Supabase'in kendi enjekte ettiği env'den alır). Kod geriye uyumlu: service-role bearer'ı hâlâ kabul edilir, yalnız GitHub kopyası gereksizleşti.
- `VAPID_PRIVATE_KEY` (Supabase Edge Function secret)
- `VAPID_SUBJECT` (Supabase Edge Function secret, e.g. `mailto:you@example.com`)

## AI / LLM edge functions

- `GEMINI_API_KEY` (Supabase Edge Function secret; GitHub secret DEĞİL —
  workflow'lar kullanmaz, yalnız edge runtime okur. `parse-receipt`,
  `parse-statement` ve `ai-chat` aynı anahtarı paylaşır; üretimde tanımlı.
  Elle yönetilir: `supabase secrets set GEMINI_API_KEY=...`)
- `SMS_WEBHOOK_SECRET` + `SMS_OWNER_USER_ID` (Supabase Edge Function secret;
  `parse-sms` webhook kapısı — bu liste dışında kalmasın diye burada anılır)

## Required Vercel / Supabase Setup Outside Git

## Supabase

1. Ensure production project is reachable with the CLI.
2. Store `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, and `SUPABASE_DB_PASSWORD` in GitHub secrets.
3. Keep all schema changes as migration files under `supabase/migrations/`.

## Vercel

1. Connect the repository to the Vercel project.
2. Keep the production branch as `main`; `vercel.json` disables only its
   automatic Git deployment while preserving branch previews.
3. Store `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` as GitHub
   Actions secrets.

## Required Branch Flow

1. Create branch: `feature/...`
2. Implement change
3. Run `npm run ci:local`
4. Push branch
5. Open PR
6. Wait for required `Lint and Build` to pass
7. Merge to protected `main` (merge queue when enabled)
8. `Deploy Production` runs automatically

## Notes and Guardrails

- Keep production schema changes migration-driven only.
- For schema/RPC releases, use `docs/MIGRATION_COMPATIBILITY_CHECKLIST.md` before merge.
- Do not store secret values in `.env.example`, workflow files, or source.
- Do not remove `git.deploymentEnabled.main = false` while the staged CLI flow
  is active; that would recreate duplicate production builds and bypass release
  ordering.
- Do not replace the pinned Vercel CLI version with `latest`.
- Keep `scripts/promote-vercel-deployment.mjs` team-scoped and preserve its
  production smoke + rollback behavior.
- The Playwright suite is intentionally a smoke layer right now. Expand it gradually around stable user flows.
