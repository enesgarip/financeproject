export const topics = {
  client: ['Tekrarlanan uygulama hatasını araştır', 'Aynı hata grubunu örnek verilerle yeniden üret. Hata sonrası güvenli dönüş ve tekrar denemeyi test et.'],
  sms: ['SMS okuma hatalarını azalt', 'Tanınmayan biçimler için sentetik mesajlarla ayrıştırma testi ekle. Tekrar gelen mesaj ikinci bir harcama oluşturmamalı.'],
  copies: ['Olası mükerrer kayıtları karşılaştır', 'İki kaynağı yan yana göster. Ayrı alışverişleri otomatik birleştirme.'],
  category: ['Kategori seçimini hızlandır', 'Benzer işlemler için kategori öner. Kullanıcı onayı olmadan geçmiş kayıtları değiştirme.'],
  plan: ['Taksit planı uyarılarını açıkla', 'Plan ile ekstre satırları arasındaki farkı ve kontrol edilecek adımı göster.'],
  flow: ['Yarım kalan adımları sadeleştir', 'Formdan çıkıldığında taslağı koruma ve kaldığı adıma dönme seçeneklerini incele.'],
  failure: ['Tekrarlanan işlem hatalarını incele', 'Başarısız gönderimi örnek verilerle yeniden üret. Tekrar denemede çift kayıt oluşmadığını doğrula.'],
  idea: ['Yeni özellik önerisi', 'Kullanıcı akışını ve kabul ölçütlerini yalnız sentetik örneklerle açıkla.'],
} as const
export type Topic = keyof typeof topics

export function agentTemplate(topic:Topic) {
  if (topic === 'idea') return null
  const [name,body] = topics[topic]
  return {title:'[Denge Codex] ' + name, body}
}
