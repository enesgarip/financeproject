# Geliştirme merkezinden Codex görevi

## Kullanım

1. Bugün ekranında zile dokunup Geliştirme sekmesini aç. Önerilerden birini seç.
2. Geliştirme görevini önizle bölümünü aç. Özel notlarını kullanmak istersen metni kopyalayıp kendi Codex oturumunda incele. Serbest fikirler için otomatik tetikleyici yoktur.
3. Sabit önerilerde **Codex ile değişiklik hazırla** seçeneğini aç. Şablondaki başlık ve açıklama herkese açıktır. Kişisel bilgi ekleme.
4. GitHub bağlantısı yalnız formu açar. Depo sahibi aynı başlık ve açıklamayla yeni kayıt yayımladığında etkin ajan ücretli bir çalışma başlatabilir. Sonradan düzenlemek çalışmayı başlatmaz veya durdurmaz. Normal GitHub şablonu tetikleyici içermez.
5. [Çalışmalar](https://github.com/enesgarip/financeproject/actions/workflows/denge-codex.yml) sayfasında kayıt numarasını bul. İptal için çalışan işte **Cancel workflow** seç. Sonuçları indirmek için GitHub oturumu gerekir.

## Etkinleştirme

Akışın GitHub tarafından çalıştırılması için `.github/workflows/denge-codex.yml` varsayılan dalda bulunmalı. Depo sahibinin Settings → Secrets and variables → Actions altında yalnız bu iş için bütçesi izlenen bir OpenAI API projesine ait anahtarı **Secrets** bölümüne `DENGE_CODEX_API_KEY` adıyla, **Variables** bölümüne `DENGE_CODEX_ENABLED` değerini `true` olarak eklemesi gerekir. Anahtarı sohbete, tarayıcıya, issue metnine veya VITE değişkenlerine koyma. ChatGPT aboneliği API ücretlerini karşılamayabilir. Değişkeni kaldırmak yeni çalışmaları engeller. Çalışan işleri ayrıca iptal et. GitHub kuruluşunun Actions ilkeleri sabitlenmiş openai/codex-action sürümüne izin vermelidir.

## İnceleme ve yayın

İlk iş, kayıt açıldığında varsayılan daldaki commit üzerinde geçici bir dal oluşturur. Uzak dala göndermez. Ajan yalnız sabit konu metnini kullanır. İkinci iş ayrı bir makinede aynı temel commit üzerine yamayı uygular ve `npm run verify` çalıştırır. Otomatik tarayıcı testi bu komuta dahil değildir.

Bir günlük **unverified-proposal** ara dosyası testten geçmemiştir. Yalnız başarıyla biten doğrulamadaki yedi günlük **review-issue-N-SHA** çıktısını incele. Beklenen dosya `review.patch`. Her iki çıktı da açık depoda erişilebilirdir. Doğrulama kodun güvenli olduğunu garanti etmez.

- Yamanın metnini ve değişen yolları önce elle incele. Yalnız kaynak TypeScript/CSS, tarayıcı testleri ve Markdown rehberleri kabul edilir. Silme, sembolik bağlantı, yapılandırma, veritabanı ve iş akışı dosyaları kapsam dışıdır. En fazla 20 dosya kabul edilir.
- Ayrı bir çalışma ağacında, arşiv adındaki temel commit ile başla. `git apply --check review.patch` ve incelemeden sonra `git apply review.patch` kullan. Gerçek verileri veya üretim anahtarlarını yükleme.
- İlgili tarayıcı testlerini çalıştır. Değişikliği kabul edersen normal PR yolunu kullan. Bu işin ana dala yazma, PR birleştirme veya yayın izni yoktur.

## Doğrulama

`node --test tests/guards/agent.guard.test.mjs` kimlik, sabit şablon, dosya kapsamı ve temiz çalışma ağacına uygulamayı sınar. `npx playwright test centers.spec` bağlantı önizlemesini dışarıya kayıt göndermeden doğrular. Gerçek API çağrısı ancak etkinleştirme ve görev onayı sonrasında sınanabilir.

## Gece taraması ve sonuç ölçümü

Ana dalda GitHub Actions etkinse Denge layout discovery her gece Türkiye saatiyle 03.17 için planlanır. Actions ekranından da başlatılabilir. Bu akış Codex anahtarı kullanmaz. Chrome üzerinde 320, 390 ve 1440 pikselde Bugün, Hesaplarım, Planım ve Portföyüm ekranlarını sentetik verilerle açar. Yatay sayfa taşması, bölüm başlığı ve kart borcu satırını ölçer. Herhangi bir ekran yüklenmezse öneri üretmez.

Başlık veya kart borcu taşarsa yalnızca önceden tanımlanmış satır kaydırma kurallarını geçici çalışma alanında bir kez dener. Desteklenmeyen taşma, eksik rapor veya başarısız doğrulama elle inceleme gerektirir. Aynı koşulların tekrar ölçümü, kart ve merkez testleri ile genel doğrulama geçerse ilgili çalışmadan yedi gün boyunca layout.patch indirilebilir. Otomatik birleştirme veya yayın yoktur. Düzeltilmemiş sorun sonraki gece tekrar tespit edilebilir. Yerel kontrol için `npx playwright test discovery.spec` çalıştır.

Bildirimler → Geliştirme ekranında son yedi gün ve önceki yedi gün karşılaştırılır. İki dönemde de en az on sonuç varsa başarısız kayıt sayısı, tamamlanan ve başarısız kayıtların toplamına bölünür. Bu oran denemeleri ölçer. Bir güncellemenin etkisini tek başına kanıtlamaz. Kullanım bilgileri GitHub'a aktarılmaz.

### Son ekran taraması

Bildirimler → Geliştirme, ana dalın son taramasını herkese açık GitHub Actions API üzerinden okur. Otomatik ve elle başlatılan çalışmalar ayrılır. Saat Türkiye saatidir. Üç genişlik ve dört ekran için başlık, kart borcu ve sayfa taşmaları ölçülür. Çalışma kaydındaki Layout-v1 adımı ilk ölçümü taşır. Düzeltme hazırlansa da ilk bulgular görünür. Doğrulanan yama için çalışma kaydındaki Artifacts bölümünü aç. GitHub erişilemediğinde Yenile ile tekrar dene. Tarayıcı GitHub'a hesap bilgisi veya finansal veri göndermez.
