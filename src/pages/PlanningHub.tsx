import { Outlet } from 'react-router'
import { HubNav } from '../components/HubNav'
import { planningHubTabs } from '../components/navigation'

export function PlanningHub() {
  return (
    <div>
      <HubNav tabs={planningHubTabs.filter((tab) => tab.to === '/odemeler' || tab.to === '/odemeler/baglamlar')} secondaryTabs={planningHubTabs.filter((tab) => tab.to !== '/odemeler' && tab.to !== '/odemeler/baglamlar')} />
      <Outlet />
    </div>
  )
}
