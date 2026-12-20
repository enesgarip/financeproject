import { createContext } from 'react'

export type TimelineView = {
  search: string
  account: string
  month: string
  scope: string
  direction: string
  limit: number
  expanded: string
  filtersOpen: boolean
  scroll: number
}

// One in-memory cache per signed-in shell. Nothing goes in URLs or persistent storage.
export function createTimelineMemory() {
  const views = new Map<string, TimelineView>()
  return {
    read: (key: string) => views.get(key),
    save(key: string, view: TimelineView) {
      views.delete(key)
      views.set(key, view)
      if (views.size > 12) views.delete(views.keys().next().value!)
    },
  }
}

export const TimelineMemory = createContext<ReturnType<typeof createTimelineMemory> | null>(null)
