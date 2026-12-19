import { v2 } from '../v2/navigation'
import { Outlet, useLocation } from 'react-router'
import { HubNav } from '../components/HubNav'
import { analysisHubTabs } from '../components/navigation'

export function AnalysisHub() {
  const { pathname } = useLocation()
  if (v2 && pathname === '/analiz/detay') return <Outlet/>
  return (
    <div>
      <HubNav tabs={analysisHubTabs.filter((tab) => tab.to !== '/analiz/asistan')} secondaryTabs={analysisHubTabs.filter((tab) => tab.to === '/analiz/asistan')} />
      <Outlet />
    </div>
  )
}
