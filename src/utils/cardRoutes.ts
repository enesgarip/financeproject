// Tüm kartları kapsayan bağlantılar. Tek kart dökümleri ayrıca card kimliğini taşır.
export const cardRoutes = {
  addAccount: '/kartlar?section=hesaplar&new=1',
  credit: '/kartlar?section=kartlar',
  provisions: '/kartlar?section=kartlar&view=summary&panel=provizyon',
  statements: '/kartlar?section=kartlar&view=summary&panel=ekstreler',
  installments: '/kartlar?section=kartlar&view=summary&panel=taksitler',
} as const
