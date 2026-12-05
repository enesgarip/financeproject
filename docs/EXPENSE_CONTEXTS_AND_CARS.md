# Expense Contexts and Cars

## Güncel görünüm · Aralık 2026

Araç işlemleri altında gider ekleme, kart hareketi bağlama ve araç kayıtları
bir aradadır. Hatırlatıcılar ilgili araç görünümünde ayrıca açılır.
Gider grupları aktif ve tamamlanan kayıtları kendi görünümünde ve kendi
boş durumuyla gösterir. Yönetim ve hareket bağlama işleri grup bilgisine
yakındır. İşlemler aşağıdaki etiketleme ve bakım sözleşmesini kullanır.
[Arayüz mimarisi](UI_ARCHITECTURE.md)

8 Kasım bağlı akışlar: `docs/LINKED_FINANCE_WORKFLOWS.md`.
Araç/aktif grup kartından ortak harcama hazır car/context seçimiyle açılır;
mevcut hareket hash bağlantısıyla ilişkilendirilir. Tek harcama iki rapor
etiketi taşıyabilir; etiket hatası yazılmış harcamayı başarısız saymaz.
Bakım tamamlamada tarih/km, masrafsız/mevcut kart/mevcut rapor/yeni rapor gideri
ve sonraki plan tek RPC'dir. Geçmiş, UUID tekrarı ve sürüm kontrolü kalıcıdır.
Yeni rapor gideri hesap/ledger yazmaz; JSON restore/reset kapsamındadır.

Bu doküman `/odemeler/baglamlar` ve `/varliklar/araclar` için davranış kaynağıdır.

## Değişmezler

- Özellikler finans çekirdeğine yazmaz. Ledger, kart borcu, ekstre, net değer, bütçe uyarısı ve nakit akışı mevcut kaynaklarından türemeye devam eder.
- Kart gideri `card_expenses` içinde tek kez bulunur; `car_id` / `context_id` yalnız raporlama etiketidir.
- Kart-dışı gider `car_expenses` veya `context_expenses` içinde bulunur. UI aynı gerçek giderin kart ve manuel kaynakta iki kez girilmemesi gerektiğini açıklar.
- RLS own-row politikalarına ek olarak kart annotation trigger'ı hedef araç/bağlamın aynı kullanıcıya ait olduğunu doğrular.

## Genel gider bağlamları

13 Ekim 2026 görsel düzeni: grup satırı min-width:0 kullanır; uzun ad sarılır
ve Tamamla/Sil düğmeleri küçülmeden görünür kalır. Kart harcaması etiketlemede
560px altında açıklama/tarih/tutar ve grup seçicisi alt altadır. Tutar veya
eylem kırpılmaz; etiketleme/tamamlama/silme iş kuralları değişmez.

`expense_contexts.kind` şu türlerden biridir: `pet`, `health`, `hobby`, `business`, `travel`, `project` (DB `expense_contexts_kind_check` bunu zorlar). Türler tek kaynakta — `EXPENSE_CONTEXT_KINDS` registry (`utils/expenseContexts.ts`) — `{ label, categories, timeboxed }` olarak tanımlıdır; kod başka yerde tür ismini elle karşılaştırmaz (kategori/tarih/ikon hep registry'den türer). Yeni tür eklemek: registry'ye bir satır + CHECK'i genişleten migration + sayfada ikon eşlemesi.

`timeboxed: false` türler (pet/health/hobby/business) süresizdir — tarih göstermez, "Süresiz" rozeti taşır. `timeboxed: true` türler (travel/project) opsiyonel bütçe + tarih aralığı taşır; burn-down tüm zamanlar birleşik giderinden hesaplanır. Kural: **düzenli/tekrar eden giderler (kira, fatura) abonelik/Ödeme Takvimi'ne aittir; bağlam bir "şey"in (özellikle düzensiz) toplam maliyeti içindir.**

**Süre / süresizlik.** `starts_on` ve `ends_on` nullable; DB ve form tarihi zorunlu tutmaz. Evcil hayvan doğası gereği süresizdir — formu tarih alanı göstermez (`kind==='pet'`). Proje türünde tarihler opsiyoneldir; **bitiş boş bırakılırsa bağlam süresiz** sürer. `ends_on` null olan her bağlam özet kartında "Süresiz" rozetiyle işaretlenir.

## Gider grubunu tamamlama (2026-10-10)

`expense_contexts.completed_at` nullable zaman damgasıdır: NULL aktif, dolu
ise tamamlanmıştır. Tamamlama giderleri, kart etiketlerini, bütçe ve toplamları
korur; ledger/bakiye/borç yazmaz. Bitiş tarihi otomatik tamamlama değildir.
Aktif ve Tamamlanan görünümleri ayrıdır; tamamlanan gruplar yeni manuel gider
ve kart etiketi seçiminden çıkar. Önceden atanmış etiket adı korunur, seçicide
“tamamlandı” olarak gösterilir. Yeniden açmak yalnız zaman damgasını temizler.
Silme mevcut yıkıcı davranışını korur ve tamamlama için kullanılmaz.
Durum güncellemesi mevcut own-row UPDATE RLS politikasından geçer.
JSON yedek tablo satırlarını aynen taşır; eski yedekte eksik alan NULL varsayılır.
Gerçek DB regresyonu: `supabase/tests/expense_contexts_and_cars.sql`.

## Kart harcaması etiketleme (S2/S3, 2026-08-11)

- **Etiketlenebilir liste provizyonları da kapsar.** `fetchTaggableCardExpenses`
  (`cardsRepo.ts`) `posted` + `provision` durumlarını harcama tarihine göre listeler:
  SMS'ten yeni düşen harcamalar önce `provision` gelir; kesinleşene kadar listede
  olmazsa bağlam atanamıyordu. Etiketleme kart borcunu değiştirmediği için
  provizyonu dahil etmek güvenli (S2).
- **Kısmi provizyon kesinleşmesi `context_id`'yi korur.** `post_card_provision`
  kısmi kesinleşmede kalan provizyonu orijinal satırda bırakıp kesinleşen kısım
  için yeni `card_expenses` satırı açar; `context_id` artık yeni satıra kopyalanır
  (migration `20260811100000_partial_provision_keeps_context.sql`), yoksa etiketli
  provizyonun kesinleşen kısmı bağlam özetlerinde görünmüyordu (S3).

## Yakıt ölçümü

Litre ve odometre, hem manuel araç giderinde hem etiketli kart giderinde nullable annotation'dır. Tüketim ardışık ve artan odometreli dolumlar arasında hesaplanır:

- `L/100 km = sonraki dolum litresi × 100 / kilometre farkı`
- `TL/km = ölçümlü dolum maliyeti / kilometre farkı`

İlk dolum baz noktasıdır. Eksik veya geriye giden kilometre tüketim mesafesi üretmez.

## Hatırlatıcı ve push

`car_reminders` tarih, kilometre veya ikisini taşır. Sayfada 30 gün / 1.000 km kala “Yaklaşıyor”, hedef geçince “Gecikti” görünür. Tarihli reminder için `push-notify` 7 gün kala `car_reminder_due_7d` üretir ve `notification_preferences.cars_enabled` kapısına uyar.

Tekrarlı işte sonraki tarih/km gerçekleşen tarih/km + repeat_months/repeat_km olarak önerilir ve düzenlenebilir. Sonraki iki alan boşsa hatırlatıcı kapanır; tamamlanma makbuzu korunur. Eski vade üzerinden sessiz öteleme yapılmaz.

## TCO

Araç maliyet karnesi birleşik giderlerden yıl toplamı, yıl içinde geçen gün başına maliyet, önceki yıl toplamı ve yakıt metriklerini üretir. İndirilen PNG araç/plaka, banka veya hesap adı içermez.
