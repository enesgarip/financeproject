# Denge proje bağlamı

## Current entry points

The production default is [Denge V2](DENGE_V2.md). The Today bell opens `/?bolum=bildirim`. Its two views share open reviews. [Activity tracking](ACTIVITY_TRACKING.md) owns review state. Development notes are stored per browser and user. [Data health](DATA_HEALTH_ARCHITECTURE.md) covers recovery, outbox and review semantics.


For AI/Codex sessions, start with `docs/AI_CONTEXT_INDEX.md` to choose the
smallest relevant context path before reading this full project map.

## Purpose

Denge is a Turkish personal finance PWA for tracking:

- cash and investment assets
- bank cards and credit cards
- loan balances and installments
- personal debts/receivables
- recurring and one-off payments
- card expenses, provisions, statements, and installment plans
- savings goals and salary history
- dashboard-level cash flow and data health signals

The main product goal is to make monthly financial load visible before due dates are missed.

> Kanonik kurallar `CLAUDE.md`'de, dosya haritası `docs/AI_CONTEXT_INDEX.md`'de.
> Bu dosya domain + tablo + route haritasını tutar.

## Current Tech Stack

- Frontend: React 19 + TypeScript + Vite 7
- Data fetching/cache: **TanStack Query** (use-case hook'ları `src/app/*`)
- Routing: `react-router` v8 (declarative mode; `react-router-dom` re-export package is not used)
- Styling: Tailwind CSS v4
- UI primitives: local `src/components/ui/*` wrappers plus Radix-based patterns
- Icons: `lucide-react`
- Backend/BaaS: Supabase (Postgres + Auth + Edge Functions)
- Auth: Supabase Auth (email/password)
- Database: Postgres via Supabase, with RLS (her public tablo RLS açık, CI denetler)
- Error tracking: uzak servis YOK (Sentry 2026-08-19'da kaldırıldı; DSN üretimde boştu).
  Çökme yakalama `src/components/AppErrorBoundary.tsx`, teşhis Vercel + Supabase logları.
- Deployment target: Vercel (protected `main` merge = production deploy)
- PWA assets: `public/manifest.webmanifest`, `public/sw.js`

## Güncel arayüz ve yayın

Günlük dört hedef Özet, Hesaplar, Ödemeler ve Varlıklar'dır. Kişiler,
Krediler, Analiz ve Kontrol masaüstünde Yönetim grubundan, telefonda
Diğer menüsünden açılır. Başlıktan finansal kayıt, özellik araması ve
tutar gizleme işlemlerine ulaşılır.
[Arayüz mimarisi](UI_ARCHITECTURE.md) · [Dil sözlüğü](UI_GLOSSARY.md) ·
[Güncel demo görselleri](screenshots/README.md)

CI ve production'da lint/coverage/audit ile build paraleldir; zorunlu
`Lint and Build` iki sonucu toplar. Tek production artifact, gerekli
DB/yedek/edge kapıları ve smoke/rollback sırası korunur. Süre raporu ve
cache/release ayrıntıları `docs/PIPELINE.md`'dedir.

## App Structure

## Frontend

- App shell and routes: `src/App.tsx`
- Auth state: `src/auth/*`
- Shared generic CRUD page: `src/components/CrudPage.tsx`
- Layout/navigation: `src/components/Layout.tsx`, `src/components/BottomNav.tsx`, `src/components/navigation.ts`
- Pages:
  - `DashboardPage.tsx`
  - `AssetsPage.tsx` (Varlıklar hub: `AssetsHub.tsx` → varlıklar + `SalaryPage.tsx` + `GoldPage.tsx` + `BorsaPage.tsx` + `CarsPage.tsx`)
  - `CardsPage.tsx`
  - `LoansPage.tsx` / `DebtsPage.tsx` (Borçlar hub: `LiabilitiesHub.tsx`)
  - `PaymentsPage.tsx` / `PlanningPage.tsx` / `PurchaseDecisionPage.tsx` / `WishlistPage.tsx` / `ExpenseContextsPage.tsx` (Ödemeler hub: `PlanningHub.tsx`)
  - `AnalysisPage.tsx` / `AnalysisDetailPage.tsx` / `AssistantPage.tsx` (+ `AnalysisPage.*` parçaları; Analiz hub: `AnalysisHub.tsx`)
  - `DataHealthPage.tsx` / `DataHealthOperationsPage.tsx` / `UsageStatisticsPage.tsx` (Kontrol hub: `DataHealthHub.tsx`)
  - `LoginPage.tsx`

## Backend / Data (katmanlı — ESLint ile zorlanır)

```
domain   → src/utils/*               Saf hesap/iş kuralı. Supabase görmez. Yoğun test.
data     → src/data/repositories/*   TEK Supabase teması. Result<T> döndürür.
app      → src/app/*                 TanStack Query use-case hook'ları (useFinanceSnapshot).
ui       → src/pages, src/components  "Aptal" sunum. Supabase görmez.
services → src/services/*            RPC sarmalayıcıları (kasıtlı; doğrudan supabase).
lib      → src/lib/*                 supabase client, push client, harici istemciler.
```

- Supabase client: `src/lib/supabase.ts` (UI'dan import etmek ESLint HATA'sı)
- Typed schema and RPC contracts: `src/types/database.ts`
- SQL migrations: `supabase/migrations/*`
- Repositories: `src/data/repositories/*` (her domain için bir repo, `Result<T>`)

Backend behavior is split between direct table CRUD (repo katmanından) ve
finance-specific mutation'lar için Supabase RPC çağrıları (`src/services/*`).

## Para modeli (EN ÖNEMLİ KURAL)

- Para hesabı/karşılaştırması **yalnız `src/utils/money.ts`** üzerinden
  (`roundTL`, `equalsTL`, `greaterThanTL`, `toKurus`/`toTL`, `sumTL`). Çıplak
  `Math.round(x*100)/100` veya `+0.01` toleransı yazma.
- Ledger tabloları parayı **işaretli integer kuruş** (`amount_kurus bigint`) tutar.
- **Ledger invariant'ları:** kart borcu → `card_ledger`, banka bakiyesi →
  `account_ledger`, kredi özeti → `loan_installments` (AFTER trigger). Her SQL
  trigger'ın saf TS ikizi var (`financeSummary.ts`). Düzeltme = ters kayıt
  (append-only), asla geçmişi UPDATE etme. Detay: `CLAUDE.md`.

## Important Domain Areas

## Cards

Cards are the densest domain area in the repo. The current model includes:

- bank cards (`banka_karti`) with `current_balance`
- credit cards (`kredi_karti`) with:
  - `credit_limit`
  - `debt_amount`
  - `statement_debt_amount`
  - `current_period_spending`
  - `provision_amount`
  - `statement_day`
  - `due_day`
  - optional `limit_group_name` for shared-limit cards

Supporting tables/features:

- `card_expenses`
- `card_installments`
- `card_statement_archives`
- `card_statement_payments` (append-only partial/minimum statement payments; remaining balance is derived — K7)
- `card_current_settlements` (full current-period payments made before statement cut)
- card-related RPCs such as `add_card_expense`, `post_card_provision`, `cut_card_statement`, `cut_due_card_statements`, `pay_card_statement`, `pay_card_debt`

Credit-card installments are planning rows inside the card statement flow. They are not separate debt, and a linked statement payment is responsible for closing the included installment rows.

## Planning / Monitoring

The app has several planning-oriented layers already in place:

- dashboard monthly cash flow projection
- upcoming payment reminders
- credit limit usage grouping
- budget alerts based on card expenses
- installment calendar summaries
- data integrity checks and safe-fix workflows in `DataHealthPage`

Deterministic Data Health recomputations use
`apply_data_health_safe_repairs`: each 1..100-entry, duplicate-free plan is
single-domain, owner/type checked, target-locked, exact-`updated_at` guarded, and
bound to its idempotency key. The bulk UI includes only card/account repairs;
loan summary drift is submitted as an individual loan-domain action.

## Key Utilities

Para çekirdeği `src/utils/money.ts` (zorunlu — bkz. "Para modeli"). Konuya göre
util ↔ repo ↔ sayfa eşlemesinin **tam ve güncel listesi** `docs/AI_CONTEXT_INDEX.md`
tablosundadır; burada tekrarlamak drift yaratır.

## Route Model

Üretimde beş ana bölümün bağlantıları için [V2 rehberine](DENGE_V2.md) ve `src/v2/navigation.ts` dosyasına bak. Aşağıdaki yollar klasik görünümden de erişilir.

Ekran adreslerinin kaynağı `src/App.tsx`, etiketlerin kaynağı
`src/components/navigation.ts` dosyasıdır.

| Rota | Görünüm ve alt ekranlar |
| --- | --- |
| `/` | Finans özeti |
| `/kartlar` | Hesaplar ve kartlar. Kredi kartları `?section=kartlar`, harcama girişi `?section=kartlar&panel=manuel` ile açılır. |
| `/varliklar` | Varlıklar. `?view=records` varlık kayıtlarına açılır. Alt ekranlar `/varliklar/maas`, `/varliklar/altin`, `/varliklar/borsa` (Hisseler) ve `/varliklar/araclar`. |
| `/borclar/krediler`, `/borclar/kisiler` | Krediler ve Kişiler. Kişiler'de `?section=takip` Sadece takip bölümünü açar. |
| `/odemeler` | Ödemeler. Alt ekranlar `/odemeler/hedefler` (Bütçe ve hedefler), `/odemeler/alsam-mi`, `/odemeler/liste` (Alınacaklar) ve `/odemeler/baglamlar` (Gider grupları). |
| `/analiz` | Analiz. `/analiz/detay` Ayrıntılı analiz, `/analiz/asistan` Asistan ekranıdır. |
| `/veri-sagligi` | Veri kontrolü. `/veri-sagligi/islemler` Bakım, `/veri-sagligi/kullanim` Kullanım istatistikleri ekranıdır. |
| `/login` | Oturum açma. |

Finans ekranları `ProtectedRoute` ile oturum gerektirir. Eski adresler
filtre ve bölüm hedefini koruyarak aşağıdaki adreslere yönlenir.

- `/borclar` ve `/krediler` → `/borclar/krediler`
- `/borclar/kartlar` → `/kartlar?section=kartlar`
- `/alsam-mi` → `/odemeler/alsam-mi`
- `/analiz/araclar` → `/varliklar/araclar`
- `/analiz/trendler` → `/analiz`
- `/analiz/servet` → `/analiz/detay#enflasyon`
- `/analiz/kayitlar` → `/analiz/detay`
- Tanınmayan adresler → `/`

## Database Notes

From the current typed schema, main tables are:

- `assets`
- `cards`
- `card_expenses`
- `budgets`
- `savings_goals`
- `savings_goal_components`
- `savings_goal_sources` (hedefin biriken tutarını türettiği kaynaklar: varlık / kategori / tüm varlıklar / banka hesabı / kasa kovası)
- `card_installments`
- `card_statement_archives`
- `card_statement_payments`
- `card_current_settlements`
- `loans`
- `loan_installments`
- `debts`
- `personal_tracking_entries` (geri beklenmeyen kişi ödemeleri; finansal toplamlar dışında)
- `payments`
- `transaction_history`
- `salary_history`
- `credit_score_history` (manuel Findeks sorgu geçmişi; finansal hesaplara katılmaz)
- `dismissed_upcoming_items`
- `card_ledger` / `account_ledger` (append-only signed-kuruş event ledgers; trigger/correction-RPC owned)
- `account_reconciliations` (bank-vs-app drift snapshots; `drift` immutable, resolution ayrı kolonda)
- `card_aliases` (SMS/import kart eşleme takma adları)
- `sms_log` (tanınmayan/işlenen SMS kayıtları)
- `push_subscriptions`, `notification_log` (Web Push abonelik + gönderim günlüğü)
- `net_worth_snapshots` (günlük net değer fotoğrafı)
- `gold_lots` (altın lot/ledger)
- `asset_value_events` (manuel varlık değer olayları: önceki→yeni değer kuruş + dönem katkısı; BES getirisi buradan türer)
- `stock_trades` (hisse işlem defteri: buy/sell/opening, adet, birim fiyat, komisyon, tarih; assets Hisse satırı kanonik pozisyon, bu tarihçe). Pozisyon ve getiri hesabına yalnızca aynı semboldeki mevcut hisseye bağlı işlemler girer. Tekli veya toplu silme sonrası bağlantısı boşalan kayıtlar işlem geçmişinde kalır.
- `wishlist_items` (alışveriş listesi)
- `data_health_repair_runs` (canonical request, idempotency, batch status/counts)
- `data_health_repair_steps` (per-target before/after repair receipts)
- `data_health_issue_acknowledgements` (reversible per-user accepted issue IDs)
- `kasa_buckets` (kasa modu: bakiye kova ayırma — planlama overlay'i, ledger değil)
- `notification_preferences` (Web Push tür tercihleri + sessiz saatler; user_id PK)
- `cars`, `car_expenses`, `car_reminders` (saf araç gideri, yakıt ve bakım/yenileme merceği)
- `expense_contexts`, `context_expenses` (evcil hayvan / proje kart-dışı raporlama satırları)

Most rows are user-scoped with `user_id`. RLS is a core security assumption.
Data Health repair receipt tables grant authenticated users own-row SELECT only;
the security-definer repair/reset boundary owns their writes and cleanup.
Issue acknowledgements follow the same own-row read + auth-bound RPC write model
and are restored as user support preferences, never as finance history.

## Current Product Shape

This is not just a simple CRUD app anymore. It has evolved into:

- a personal ledger
- a monthly planning tool
- a credit card statement/installment tracker
- a purchase-decision ("alsam mı") support surface
- a data quality repair surface

Any new work should preserve that direction instead of reducing the app back to plain list management.
