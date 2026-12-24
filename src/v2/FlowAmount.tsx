import { useBalancePrivacy } from '../hooks/useBalancePrivacy'

export type Flow = 'inflow' | 'outflow' | 'neutral' | 'card'

export function FlowAmount({value,flow,ledger=false}:{value:number;flow:Flow;ledger?:boolean}) {
  const {formatAmount,hidden} = useBalancePrivacy()
  if (hidden || flow === 'neutral' || !value) return <strong>{formatAmount(value)}</strong>
  const incoming = flow === 'inflow'
  const label = flow === 'card' ? 'Karta yansır'
    : ledger ? (incoming ? 'Borç azaldı' : 'Borç arttı')
    : incoming ? 'Giriş' : 'Çıkış'
  const sign = flow === 'card' ? '' : (ledger ? !incoming : incoming) ? '+' : '−'
  return <strong className={'v-flow v-'+flow}>
    <small>{label}</small>{sign}{formatAmount(Math.abs(value))}
  </strong>
}
