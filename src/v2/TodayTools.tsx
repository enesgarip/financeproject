import { Plus, Settings2 } from 'lucide-react'
import { Link } from 'react-router'
import { useQuickActions } from '../components/QuickActions'
import { defaults, shortcuts, type useTodayPreferences } from './useTodayPreferences'

export function TodayTools({value,update,status}:ReturnType<typeof useTodayPreferences>) {
  const {toggle} = useQuickActions()
  const slots = ['first','second'] as const
  return <div className="v-tools">
    <div className="v-actions">
      <button onClick={toggle}><Plus/>İşlem ekle</button>
      {slots.map(slot=>{
        const [name,to,Icon] = shortcuts[value[slot]]
        return <Link key={slot} to={to}><Icon aria-hidden/>{name}</Link>
      })}
    </div>
    <details>
      <summary><Settings2 size={16} aria-hidden/>Bugünü düzenle</summary>
      <div className="v-tile">
        {slots.map((slot,i)=><label key={slot}>{i+1}. favori
          <select value={value[slot]} onChange={event=>{
            const next = event.target.value as keyof typeof shortcuts
            const other = slots[1-i]
            update({...value,[slot]:next,[other]:value[other]===next ? value[slot] : value[other]})
          }}>
            {Object.entries(shortcuts).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}
          </select>
        </label>)}
        <label>Son işlemler<input type="checkbox" checked={value.recent} onChange={e=>update({...value,recent:e.target.checked})}/></label>
        <label>Genel durum<input type="checkbox" checked={value.summary} onChange={e=>update({...value,summary:e.target.checked})}/></label>
        <button onClick={()=>update(defaults)}>Varsayılana dön</button>
        <small role="status">{status}</small>
      </div>
    </details>
  </div>
}
