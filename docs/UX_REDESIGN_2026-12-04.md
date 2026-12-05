# Denge uçtan uca arayüz incelemesi

4–5 Aralık 2026. Rota ve kaynak incelemesi giriş ekranını, 20 oturumlu
görünümü, ortak gezinmeyi ve bu ekranlardan açılan kayıt yollarını kapsar.
Ekran adları çalışan uygulama üzerinden, finans terimleri ve tutar kapsamı
ilgili hesaplama kodundan kontrol edildi. Kullanım yoğunluğuna ilişkin
önceki bulgular 2–3 Aralık incelemesinden gelir.
[Önceki kullanım incelemesi](UX_USAGE_REVIEW_2026-12-02.md) ·
[Canlı rota haritası](PROJECT_CONTEXT.md#route-model)

## Görev ve ekran incelemesi

| Görev | Karışıklık kaynağı | Tasarım kararı |
| --- | --- | --- |
| Oturum açma | Tanıtım bilgisi, hesabına girmek isteyen kişinin önündeki ana formun dikkatini bölebiliyordu. | Giriş formu önce, masaüstü marka paneli sağda. Şifre görünürlüğü formdan değiştirilebilir. Başarılı giriş, hedef sayfayı filtre ve bölüm bağlantısıyla açar. |
| Bir sayfaya gitme | Masaüstünde günlük ve diğer hedefler menünün ayrı uçlarındaydı. Belgeler telefonda eski Borçlar / Plan yollarını gösteriyordu. | Sol menüde Günlük ve Yönetim bağlantıları art arda. Mobilde dört günlük hedef ve Diğer. Rota krokisi çalışan navigasyonla eşleşir. |
| Bir işlem başlatma | Özellik araması, hızlı eylem ve hesap yönetimi aynı göreve farklı bağlamlardan giriyor. | İşlem harcama, transfer ve planı doğrudan gösterir. Diğer işlemler ayrı açılır. Ara ve keşfet özellik dizinine gider. |
| Bu ayın harcamasını okuma | Harcama ayı, fatura vadesi ve nakit görünümü farklı kapsam kullanıyor. | Ay seçimi harcama tutarını ve kategorileri değiştirir. Faturaların cari ayı sabittir. Alt bölüm nakit ve 30 günlük vadeleri içerir. |
| Banka ve kart durumunu okuma | Bakiye, ödenecek ekstre, dönem içi ve toplam yükün benzer sunumu tutarların kapsamını belirsiz bırakıyordu. | Banka ve nakit alt toplamları etiketlenir. Kredi kartlarında ödenecek ekstre öne çıkar, dönem içi, taksit ve provizyon ayrı dökümlerdir. Transfer doğrudan mevcut kaynak seçimini açabilir. |
| Varlığı veya gelir geçmişini açma | Genel varlık değeri ile altın miktarı, hisse pozisyonu, maaş geçmişi ve araç gideri farklı ölçüleri izliyor. | Varlıklar, Dağılım ve Varlık kayıtları arasında geçiş sunar. Maaş, Altın, Hisseler ve Araçlar kendi kayıtlarını açar. Varlık dağılımı pozitif tutarları oranlar, negatif bakiyeler toplamda kalır. Banka okuması eksikse toplamın doğrulanamadığı görünür. |
| Altın ve hisse işlemlerini inceleme | Piyasa kuru, mevcut pozisyon, işlem geçmişi ve performans farklı ölçüler. | Altın tahmini değer, miktar ve maliyetle başlar. Hisseler önce pozisyonları, sonra dönem performansını gösterir. Tarihsel işlem girişi ile bağlı alım ve satım ayrıdır. |
| Maaş ve araç kayıtlarına ulaşma | Maaş geçmişi ve araç yönetiminde güncel durum ile ayrıntılı kayıt farklı işler. | Maaş net tutar ve yürürlük tarihini gösterir, trend gerektiğinde açılır. Araç işlemleri gider, kart hareketi bağlama ve araç kaydını bir araya getirir. |
| Ödemeyi bulma | Yaklaşan vade, takvim görünümü ve plan yönetimi aynı alanda farklı işi yapıyor. | Vadeler ve Kayıtlı planlar bağlantıyla paylaşılabilir. Planlı ödeme ekleme Vadeler’den formu doğrudan açar. Takvim ayı korunur, abonelik adayları kayıtlı planların sonunda yönetilir. |
| Bütçe ve alışverişi planlama | Birikim payı, harcama bütçesi ve karar tahmini birbirinden farklı hesaplar. | Bütçe, birikim ve ayrılan para bölüm bağlantılarıyla açılır. Alsam mı? ödeme biçimi ve taksiti formda, alışveriş öncesi ve sonrası bakiyeyi aynı tabloda gösterir. Alınacaklar satırı ürüne ait kararı açar. |
| Bir gider grubunu yönetme | Aktif ve tamamlanan gruplarda boş alanın anlamı farklı. | Her görünüm kendi boş durumunu açıklar. Grup yönetimi ve mevcut kart hareketi bağlantısı aynı görev alanında bulunur. |
| Borç ve tahsilatı takip etme | Kredi taksiti, kişisel borç ve bilgi amaçlı takip aynı para hareketi değildir. | Krediler kalan borç, sıradaki tarih ve taksit ilerlemesini birlikte gösterir. Kişiler ödeme ve tahsilat bekleyen kayıtları öne alır, Sadece takip ve kişi toplamları ayrı görünür. |
| Analiz yapma | Aylık rapor, kategori kapsamı, ayrıntılı trendler ve çıkartılabilir raporlar tek bakışta aynı önem düzeyindeydi. | Aylık değerler paylaşım eylemlerinin önünde, ödenen tutarın kırılımı açılabilir. Ayrıntılar trend, işlem filtresi ve rapor araçlarına gider. Eksik geçmişin kapsamı açıklanır. |
| Asistana soru sorma | Sohbet geçmişi, veri paylaşımı ve mesaj gönderme farklı durumlar. | Önerilen soru düzenlenebilir taslağa yazılır. Google Gemini ile hangi verilerin paylaşılacağı mesaj alanında görünür. Gönderme ayrı kullanıcı eylemidir. |
| Veriyi doğrulama | Veri bulgusu, bankayla karşılaştırma, yedek ve kullanım metriği farklı amaç taşıyor. | Açık bulgular tanı ayrıntılarından önce gelir. Okuma hatası bulgu sayısından ayrıdır. Bankayla karşılaştırma ayrı izlenir. Bakım JSON yedek, geri yükleme ve CSV incelemesi için ayrı eylemler sunar. Kullanım dönem karşılaştırmasını önce, sayaçları açılır bölümde gösterir. |

Yayın dalı, #314 ile gelen varlık kullanım etiketini, hesap listesindeki
doğrudan işlem kısayollarını ve kart listesindeki son ödeme tarihini içerir.

## Finansal kapsam

Arayüz veri okumalarını ve mevcut kayıt akışlarını kullanır. Harcama,
ödenecek ekstre, toplam kart yükü, bakiye, net değer ve ay sonuna kalan ayrı
kapsamlardır. Ödeme formu hesap etkisini ve kaydedilen sonucu gösterir.
Tutar gizleme metne gömülü tutarlar, dağılım çubukları ve oranlar için
ortak tercihi izler. Mevcut para hesapları, RPC, borç geçişleri ve defter
kayıt kuralları arayüzün finansal sözleşmesidir.
[Finans kuralları](FINANCE_RULES.md) · [Kart borcu geçişleri](CARD_DEBT_TRANSITIONS.md)

## Görseller ve kontrol

Güncel repo galerisi giriş, günlük alanlar, planlama, analiz ve veri kontrolü
için çalışan uygulamadan alınmış demo ekranlarını içerir. Kredi kartlarının ayrı görünümü, telefonda Özet ve koyu tema da galeriye dahil. Tarihli denetim kanıtları, ilgili denetim
tarihindeki davranışın kaydıdır.
[Ekran görüntüleri ve çekim adımları](screenshots/README.md) ·
[Eski denetim kayıtları](AI_CONTEXT_INDEX.md#tarihli-değişiklik-kayıtları)

- 14 PNG güncellendi. Masaüstü galerisi 1320 × 900, telefon örneği
  390 × 844 CSS piksel boyutunda. Açık ve koyu Özet ayrı çekildi.
- 2.009 birim testi ve 16 repo denetimi geçti. TypeScript ve Vite
  derlemesi tamamlandı. Toplam JS boyutu gzip ile 1.077,8 kB ölçüldü.
- Chromium turunda 132 senaryo geçti. İlk turda başarısız olan dört
  senaryo düzeltmelerden sonra ilgili gezinme, bağlantı ve form
  regresyonlarıyla birlikte 10/10 geçti. Canlı Supabase gerektiren beş
  senaryo bu çalıştırmada atlandı. WebKit bu ortamda gerekli sistem
  kitaplıkları eksik olduğu için başlatılamadı.
