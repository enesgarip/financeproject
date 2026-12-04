-- Yalnız açıklayıcı etiket; mevcut kayıtlar sınıflandırılmaz.
alter table public.assets add column usage_label text
  check (usage_label in ('spendable', 'emergency', 'long_term'));
comment on column public.assets.usage_label is
  'Kullanım amacı etiketi. Değerleme, likidite ve harcanabilir tutar hesaplarına etkisi yoktur.';
