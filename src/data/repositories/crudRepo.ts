import { readAllRows, sortRowsBy } from './readAllRows'
import { supabase } from '../../lib/supabase'
import type { AssetCategory, InsertFor, RowFor, CrudTableName, TableName, UpdateFor } from '../../types/database'
import { resultFromSupabase, voidResultFromSupabase, type Result } from '../result'

export async function fetchCrudRows<T extends CrudTableName>(
  table: T,
  orderBy: keyof RowFor<T> & string,
  ascending: boolean,
): Promise<Result<RowFor<T>[]>> {
  const { data, error } = await readAllRows(table)
  return resultFromSupabase(sortRowsBy(data ?? [], orderBy, ascending), error, 'Kayıtlar yüklenemedi.')
}

export async function deleteCrudRow<T extends TableName>(table: T, id: string): Promise<Result<void>> {
  const { error } = await supabase.from(table as never).delete().eq('id', id)
  return voidResultFromSupabase(error, 'Kayıt silinemedi.')
}

export async function saveCrudRow<T extends TableName>(
  table: T,
  payload: InsertFor<T> | UpdateFor<T>,
  editingId: string | null,
): Promise<Result<RowFor<T> | null>> {
  const response = editingId
    ? await supabase
        .from(table as never)
        .update(payload as never)
        .eq('id', editingId)
        .select()
        .single()
    : await supabase.from(table as never).insert(payload as never).select().single()

  const savedResponse = response as unknown as { data: unknown; error: Parameters<typeof resultFromSupabase>[1] }
  return resultFromSupabase(
    savedResponse.data ? (savedResponse.data as RowFor<T>) : null,
    savedResponse.error,
    'Kayıt kaydedilemedi.',
  )
}

export async function deleteAssetsByCategory(category: Exclude<AssetCategory, 'Altın'>, ids: string[]): Promise<Result<number>> {
  if (!ids.length) return resultFromSupabase(0, null)
  const { count, error } = await supabase.from('assets')
    .delete({ count: 'exact' })
    .eq('category', category)
    .neq('category', 'Altın')
    .or('source.is.null,source.neq.gold_ledger')
    .in('id', ids)
  return resultFromSupabase(count ?? 0, error, 'Varlıklar silinemedi.')
}
