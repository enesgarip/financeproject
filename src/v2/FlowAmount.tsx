import { formatPlannedAmount } from '../utils/formatCurrency'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'

export type Flow = 'inflow' | 'outflow' | 'neutral' | 'card'

export function FlowAmount({value,flow,ledger=false,estimated=false}:{value:number;flow:Flow;ledger?:boolean;estimated?:boolean}) {
  const {formatAmount,hidden} = useBalancePrivacy()
  if (hidden) return <strong>{formatAmount(value)}</strong>
  if (flow === 'neutral' || !value) return <strong>{formatPlannedAmount(value, estimated, formatAmount)}</strong>
  const incoming = flow === 'inflow'
  const label = flow === 'card' ? 'Karta yansır'
    : ledger ? (incoming ? 'Borç azaldı' : 'Borç arttı')
    : incoming ? 'Giriş' : 'Çıkış'
  const sign = flow === 'card' ? '' : (ledger ? !incoming : incoming) ? '+' : '−'
  return <strong className={'v-flow v-'+flow}>
    <small>{label}</small>{formatPlannedAmount(Math.abs(value), estimated, amount => sign + formatAmount(amount))}
  </strong>
}
