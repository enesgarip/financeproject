import { expect, it } from 'vitest'
import { compareSpending, comparisonPeriods } from './comparisonModel'
import type { Card } from '../types/database'
import type { CategoryHistory } from '../utils/categorySpending'

it('ayın son gününü kısa aya kırpar ve tamamlanmış ayda yıl sınırını aşar',()=>{
  expect(comparisonPeriods(new Date(2024,2,31),false).map(p=>p.end)).toEqual(['2024-02-29','2024-03-29'])
  expect(comparisonPeriods(new Date(2026,0,2),true).map(p=>p.end)).toEqual(['2025-11-30','2025-12-31'])
})

it('eksik dönemi sıfır saymaz, provizyon veya iptalden artış üretmez',()=>{
  const history:CategoryHistory = {expenses:[],statements:[],installments:[]}
  const cards = [{id:'a'}] as Card[]
  const expense:CategoryHistory['expenses'][number] = {
    id:'a1', user_id:'u',card_id:'a',created_at:'2026-10-01T09:00:00Z',spent_at:'2026-10-01',
    statement_archive_id:null,source:null,amount:100,description:'Örnek',category:'Market',installment_count:1,status:'posted',
  }
  history.expenses = [expense,{...expense,id:'a2',spent_at:'2026-09-01',status:'cancelled'},{...expense,id:'a3',status:'provision'}]
  const model = compareSpending(cards,history,new Date(2026,9,10),false)
  expect(model.periods.map(row=>row.total)).toEqual([null,100])
  expect(model.change).toBeNull()
  expect(model.increase).toBeUndefined()
})
