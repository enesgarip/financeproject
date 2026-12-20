import type { Card, NetWorthSnapshot } from '../types/database'
import { buildCategorySpending, type CategoryHistory } from '../utils/categorySpending'
import { addMonths, dateInputValue, endOfMonth, startOfMonth } from '../utils/date'
import { diffTL, sumTL } from '../utils/money'

export function comparisonPeriods(today: Date, completed: boolean) {
  const current = addMonths(startOfMonth(today),completed ? -1 : 0)
  const previous = addMonths(current,-1)
  const days = Math.min(today.getDate(),endOfMonth(previous).getDate())
  return [previous,current].map(month=>{
    const start = dateInputValue(month)
    const end = completed ? dateInputValue(endOfMonth(month)) : start.slice(0,8)+String(days).padStart(2,'0')
    return {start,end}
  })
}

export function compareSpending(cards:Card[], history:CategoryHistory, today:Date, completed:boolean) {
  const periods = comparisonPeriods(today,completed).map(({start,end})=>{
    const model = buildCategorySpending(cards,history,{mode:'calendar',cardId:'all',period:start.slice(0,7)},today)
    const categories = model.categories.flatMap(group=>{
      const rows = group.rows.filter(row=>row.date<=end)
      return rows.length ? [{name:group.category,amount:sumTL(rows.map(row=>row.amount))}] : []
    })
    return {start,end,categories,total:categories.length ? sumTL(categories.map(item=>item.amount)) : null}
  })
  const [before,after] = periods
  const change = before.total===null || after.total===null ? null : diffTL(after.total,before.total)
  const increase = after.categories.flatMap(item=>{
    const prior = before.categories.find(row=>row.name===item.name)
    if (!prior || prior.amount<0 || prior.amount>=item.amount) return []
    return [{name:item.name,amount:diffTL(item.amount,prior.amount)}]
  }).sort((a,b)=>b.amount-a.amount)[0]
  return {periods,change,increase}
}

export function wealthPoints(snapshots:NetWorthSnapshot[],start:string,end:string) {
  return snapshots.filter(row=>row.snapshot_date>=start && row.snapshot_date<=end)
    .sort((a,b)=>a.snapshot_date.localeCompare(b.snapshot_date))
}
