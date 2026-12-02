import { Outlet } from 'react-router'
import { HubNav } from '../components/HubNav'
import { analysisHubTabs } from '../components/navigation'

export function AnalysisHub() {
  return (
    <div>
      <HubNav tabs={analysisHubTabs.filter((tab) => tab.to !== '/analiz/asistan')} secondaryTabs={analysisHubTabs.filter((tab) => tab.to === '/analiz/asistan')} />
      <Outlet />
    </div>
  )
}
