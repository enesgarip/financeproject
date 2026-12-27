-- Yalnız sabit V2 bölüm adları. Mevcut olaylar ve akış kısıtı korunur.
alter table public.usage_events
  drop constraint usage_events_allowed_event,
  add constraint usage_events_allowed_event check (
    case kind
      when 'page' then subject in (
        '/', '/kartlar', '/varliklar', '/varliklar/maas', '/varliklar/altin',
        '/varliklar/borsa', '/varliklar/araclar', '/borclar/krediler', '/borclar/kisiler',
        '/odemeler', '/odemeler/hedefler', '/odemeler/alsam-mi', '/odemeler/liste',
        '/odemeler/baglamlar', '/analiz', '/analiz/detay', '/analiz/asistan',
        '/veri-sagligi', '/veri-sagligi/islemler'
      )
      when 'tab' then subject in (
        'accounts', 'cards', 'card-period', 'card-installments', 'card-statements',
        'card-pending', 'card-categories', 'payment-due', 'payment-plans',
        'v2-today', 'v2-accounts', 'v2-activity', 'v2-plan', 'v2-portfolio'
      )
      when 'opened' then subject in ('expense', 'transfer', 'car-service', 'purchase', 'payment')
      when 'closed' then subject in ('expense', 'transfer', 'car-service', 'purchase', 'payment')
      when 'attempted' then subject in ('expense', 'transfer', 'reserve', 'car-service', 'payment', 'backup')
      when 'failed' then subject in ('expense', 'transfer', 'reserve', 'car-service', 'payment', 'backup')
      when 'completed' then subject in ('expense', 'transfer', 'reserve', 'car-service', 'purchase', 'payment', 'backup')
      when 'discovery' then subject in (
        'overview', 'accounts', 'cards', 'foreign-sms', 'expense', 'transfer', 'card-cycle',
        'assets', 'gold', 'stocks', 'salary', 'cars', 'loans', 'people', 'payments',
        'payment-plans', 'budget', 'goals', 'monthly-goals', 'reserves', 'purchase',
        'wishlist', 'contexts', 'monthly-report', 'month-close', 'categories',
        'subscriptions', 'history', 'record-search', 'credit-score', 'inflation',
        'year-report', 'zakat', 'assistant', 'data-health', 'backup', 'notifications',
        'sms', 'client-errors'
      )
      when 'no_results' then subject = 'search'
      else false
    end
  );
