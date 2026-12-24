# Yerel Fonksiyonel Test Rehberi

Üretim derlemesi V2, geliştirme sunucusu klasik arayüzle başlar. Yerel geliştirme sunucusundaki tarayıcı testinde görünümü açıkça `/?v2=1` veya `/?v2=0` ile seç. Merkezler için `npx playwright test centers.spec automation-health`, çevrimdışı gönderim için `npx playwright test reliability.spec` çalıştır. Testler sentetik hesap kullanır.


Amaç: bir AI/geliştirici oturumunun, **prod'a dokunmadan** ve **UI login duvarına
takılmadan** gerçek RPC'leri yerel Supabase'de test edebilmesi.

## Ortam

- Yerel Supabase docker: `supabase_db_financeproject` (db `:55322`, kong/API `:55321`).
- Başlat: `npm run dev:local` (Vite'ı yerel Supabase'e bağlar). Seed: `npm run db:seed:local`.
- Test kullanıcısı: **t@t.com** (uid `11111111-1111-1111-1111-111111111111`).
  Şifre `CLAUDE.md`'de belgeli — ama aşağıdaki yöntem şifre GEREKTİRMEZ.
- **Seed demo finans verisi içerir (2026-08-24'ten beri):** 2 banka hesabı +
  3 kredi kartı (biri boş, 2'si "Aile" ortak limitli), alias'lar, ledger
  hareketleri, açık/ödenmiş ekstre arşivi, 12 kart harcaması + 1 provizyon,
  24 taksitli kredi, planlı ödemeler (talimatlı + "yaklaşık" örnekleriyle),
  maaş zam geçmişi, canlı değerlenen varlıklar, hedef + kasa kovaları, bütçe,
  istek listesi, mutabakat rozetlerinin üç durumu. Tarihler `current_date`
  bazlı GÖRECELİ (kesim hep 9 gün önce, vadeler hep ileride) → seed
  bayatlamaz, hangi gün reset atılırsa atılsın DataHealth 0 hata verir.
  Ekstre kesimi/taksit planı gibi RPC-güdümlü akışlar UI'dan denenerek üretilir
  (seed onları elle taklit etmez). Seed idempotenttir; sabit `de110000-…`
  UUID önekiyle ayırt edilir.

> **Güvenlik:** Testlerde yalnız `docker exec supabase_db_financeproject ...` (yerel
> container) kullan. `.env.local` / `npm run dev` üretim Supabase'ine bağlanabilir —
> yazma testlerinde KULLANMA. Üretime (`uleyyedkqvwsevcrhuyl`) yazma yok.

## Veri katmanı testi — kullanıcı impersonation (login gerektirmez)

RPC'ler `auth.uid()` (yani `request.jwt.claims->>'sub'`) ile sahiplik/RLS uygular.
pg_cron bakımı ve `supabase/tests/maintenance_catchup.sql` ile aynı mekanizma: bir
transaction içinde rolü + JWT claim'i ayarla, gerçek RPC'yi çağır, tabloları/ledger'ı
doğrula, `rollback` ile temiz bırak.

```bash
docker exec -i supabase_db_financeproject psql -U postgres -d postgres <<'SQL'
begin;
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
-- ör: kredi kartı + taksitli harcama
insert into public.cards (user_id,bank_name,card_name,card_type,credit_limit,statement_day,due_day)
values ('11111111-1111-1111-1111-111111111111','X','TEST','kredi_karti',50000,25,10) returning id as cc \gset
select public.add_card_expense(:'cc', 1000, 'test', '2026-08-01', 3, 'Market', 'posted');
select debt_amount, current_period_spending, provision_amount from public.cards where id=:'cc';
select * from public.card_installments where card_id=:'cc' order by installment_no;
select * from public.card_ledger where card_id=:'cc';
rollback;  -- kalıcı istersen commit
SQL
```

Kurallar:
- Beklenen değeri **iş-kuralı belgesinden** (`docs/FINANCE_RULES.md`,
  `docs/CARD_DEBT_TRANSITIONS.md`) türet — uygulama util'ini test oracle'ı yapma.
- Ana akışı **doğrudan INSERT** ile test etme; **gerçek RPC'yi** çağır (yukarıdaki gibi).
  Doğrudan INSERT yalnız özel tarih/sınır fixture kurulumu için, açıkça belirterek.
- Test kayıtlarına `LOCAL-E2E-<tarih>-<senaryo>` prefix'i ver; `rollback` ile izole tut.
- RPC imzalarını varsayma; `select pg_get_function_arguments(...)` ile DB'den al.

### Yerel UI ve README görselleri

Gerçek yerel giriş ve finansal işlem akışlarını sınamak için yerel
Supabase'deki demo hesabıyla normal giriş yap. Vite'ın loopback Supabase
adresini kullandığını doğrula.

README galerisi için `node scripts/capture-screenshots.mjs` komutu kendi
loopback Vite ortamını ve sentetik tarayıcı yanıtlarını kullanır. Yerel
veritabanı ve giriş bilgisi gerekmez.
[Yeniden çekim](screenshots/README.md)

RPC, veri kalıcılığı ve TanStack yenilemesi kabulü için ilgili işlevsel
tarayıcı senaryoları veya yukarıdaki gerçek yerel Postgres testleri kullanılır.

## Migration/RPC değişikliği doğrulama

```bash
docker exec -i supabase_db_financeproject psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f - < supabase/migrations/<yeni>.sql  # idempotent apply
npm run db:reset:local        # temiz sıralı uygulama
npm run db:lint:local ; npm run db:audit:rls:local ; npm run db:audit:grants:local
npm run db:test:all           # supabase/tests/*.sql tamamı (invariant regresyonları)
```

Regresyon testleri `supabase/tests/*.sql` (raise-on-failure). **`supabase/tests/`
altına eklenen her `.sql` CI'da otomatik koşar** (ci.yml + deploy.yml döngü adımı,
S4 düzeltmesi) — tek tek CI adımı/script bağlama kuralı kalktı. Yerelde tamamını
koşmak için: `npm run db:test:all` (`scripts/run-db-tests.mjs`, Windows uyumlu).
İstersen tek dosya için `db:test:*` script'i eklemek serbest ama zorunlu değil.

## Bağımlılık denetimi

`npm audit --omit=dev` üretim ağacını, `npm audit` geliştirme ve test araçlarını da denetler. Geçişli bağımlılıklar birden fazla üst paketi etkileyebildiğinden sonuç sayısı GitHub uyarılarıyla bire bir karşılaştırılamaz.

`minimatch@^10.0.0` için geçici olarak 11.0.8 veya üzeri 11.x kullanılır. ESLint ve TypeScript ESLint bağımlılıkları güvenli sürümü doğrudan desteklediğinde bu kuralı kaldırıp `npm ci --dry-run`, `npm audit` ve `npm run verify` ile doğrula.
