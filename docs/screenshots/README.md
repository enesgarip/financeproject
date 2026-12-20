# Denge ekran görüntüleri

[Güncel V2 galerisi](../DENGE_V2.md). Aşağıdaki galeri klasik görünüme aittir. Chromium,
26 Ekim 2026'ya sabitlenmiş tarayıcı saati ve tamamen sentetik örnek veriler
kullanır. Çekim aracı kendi geçici, yerel Vite sunucusunu açar ve Supabase
yanıtlarını tarayıcıda taklit eder. Üretim hesabı, kişisel veri, gerçek
banka ekstresi ve harici yapay zekâ çağrısı çekime girmez.

| Görsel | Rota / görünüm |
| --- | --- |
| [Giriş](login.png) | `/login` |
| [Özet](dashboard.png) | `/`, masaüstü açık tema |
| [Telefonda Özet](dashboard-mobile.png) | `/`, 390 × 844 |
| [Koyu temada Özet](dashboard-dark.png) | `/`, masaüstü koyu tema |
| [Hesaplar](accounts.png) | `/kartlar`, banka ve nakit hesapları |
| [Toplu özet](credit-summary.png) | Tüm kartların dökümleri ve limitleri |
| [Tek kart](credit-detail.png) | Mobilde ekstre, ödeme ve kullanılabilir limit |
| [Kredi kartları](credit-cards.png) | `/kartlar?section=kartlar`, ekstre ve son ödeme tarihleri |
| [Krediler](loans.png) | `/borclar/krediler` |
| [Ödemeler](payments.png) | `/odemeler`, varsayılan vade görünümü |
| [Varlıklar](assets.png) | `/varliklar` |
| [Bütçe ve hedefler](planning.png) | `/odemeler/hedefler` |
| [Analiz](analysis.png) | `/analiz` |
| [Asistan](assistant.png) | `/analiz/asistan`, sentetik sohbet |
| [Alsam mı?](decision.png) | `/odemeler/alsam-mi` |
| [Veri kontrolü](control.png) | `/veri-sagligi` |

Masaüstü görünümü 1320 × 900 CSS piksel, telefon görünümü 390 × 844 CSS
pikseldir. Piksel oranı 2, dil `tr-TR`, saat dilimi `Europe/Istanbul` ve
tarayıcı hareket tercihi azaltılmıştır.

## Yeniden çekim

Node 24 ve Playwright Chromium gerekir.

```bash
npm ci
npx playwright install chromium
node scripts/capture-screenshots.mjs
```

`CHROMIUM_PATH` ile mevcut Chromium çalıştırıcısı, `SCALE` ile piksel
oranı, `SCREENSHOT_DIR` ile çıktı dizini seçilebilir. Varsayılan çıktı
bu dizindir. Başka bir dizine alınan deneme çekimi repo görsellerini
değiştirmeden incelenebilir.

PNG'lerde beklenen rotanın ve örnek verinin göründüğünü, başlıkların ve
tutarların kesilmediğini, mobilde alt menünün erişilebilir kaldığını
kontrol et. Yeni rota eklendiğinde tabloyu ve ilgili README bağlantısını
güncelle. Tarihli denetim görselleri `docs/audit-evidence/` altında saklanır.
[Arayüz sözleşmesi](../UI_ARCHITECTURE.md) ·
[İşlevsel yerel testler](../LOCAL_TESTING.md)
