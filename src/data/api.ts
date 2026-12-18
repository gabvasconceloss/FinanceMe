import { supabase } from '@/lib/supabase'
import type { Account, Entry, NewEntry, Person, Series } from '@/domain/types'

export const QK = {
  entries: ['entries'] as const,
  people: ['people'] as const,
  accounts: ['accounts'] as const,
  series: ['series'] as const,
}

const PAGE = 1000
const num = (v: unknown): number | null => (v == null ? null : Number(v))

/** PostgREST devolve no máximo 1000 linhas por request: pagina até acabar */
async function fetchAll<T>(table: string, order: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(order, { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) throw error
    out.push(...(data as T[]))
    if (!data || data.length < PAGE) break
  }
  return out
}

export function normalizeEntry(row: Record<string, unknown>): Entry {
  const e = row as unknown as Entry
  return {
    ...e,
    amount: num(e.amount),
    settled_amount: num(e.settled_amount) ?? 0,
    installment_no: num(e.installment_no),
    installment_total: num(e.installment_total),
    sort_order: Number(e.sort_order ?? 0),
  }
}

export async function fetchEntries(): Promise<Entry[]> {
  const rows = await fetchAll<Record<string, unknown>>('entries', 'month')
  return rows.map(normalizeEntry)
}

export async function fetchPeople(): Promise<Person[]> {
  return fetchAll<Person>('people', 'name')
}

export async function fetchAccounts(): Promise<Account[]> {
  const rows = await fetchAll<Account>('accounts', 'name')
  return rows.map((a) => ({ ...a, due_day: num(a.due_day) }))
}

export async function fetchSeries(): Promise<Series[]> {
  const rows = await fetchAll<Series>('series', 'start_month')
  return rows.map((s) => ({ ...s, amount: num(s.amount), total_installments: num(s.total_installments) }))
}

/** Remove campos que o banco preenche sozinho (user_id vem de auth.uid()) */
function clean<T extends object>(row: T) {
  const { created_at: _c, updated_at: _u, user_id: _uid, ...rest } = row as T & {
    created_at?: string
    updated_at?: string
    user_id?: string
  }
  return rest
}

const CHUNK = 500

export async function insertEntries(entries: NewEntry[]): Promise<Entry[]> {
  const out: Entry[] = []
  for (let i = 0; i < entries.length; i += CHUNK) {
    const { data, error } = await supabase
      .from('entries')
      .upsert(entries.slice(i, i + CHUNK).map(clean))
      .select()
    if (error) throw error
    out.push(...(data ?? []).map(normalizeEntry))
  }
  return out
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<Entry> {
  const { data, error } = await supabase.from('entries').update(clean(patch)).eq('id', id).select().single()
  if (error) throw error
  return normalizeEntry(data)
}

export async function updateEntries(ids: string[], patch: Partial<Entry>): Promise<void> {
  if (!ids.length) return
  const { error } = await supabase.from('entries').update(clean(patch)).in('id', ids)
  if (error) throw error
}

export async function deleteEntries(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { error } = await supabase
      .from('entries')
      .delete()
      .in('id', ids.slice(i, i + CHUNK))
    if (error) throw error
  }
}

export async function upsertSeries(series: Partial<Series>[]): Promise<void> {
  if (!series.length) return
  const { error } = await supabase.from('series').upsert(series.map(clean))
  if (error) throw error
}

export async function deleteSeries(ids: string[]): Promise<void> {
  if (!ids.length) return
  const { error } = await supabase.from('series').delete().in('id', ids)
  if (error) throw error
}

export async function upsertPeople(people: Partial<Person>[]): Promise<Person[]> {
  if (!people.length) return []
  const { data, error } = await supabase.from('people').upsert(people.map(clean)).select()
  if (error) throw error
  return data as Person[]
}

export async function upsertAccounts(accounts: Partial<Account>[]): Promise<Account[]> {
  if (!accounts.length) return []
  const { data, error } = await supabase.from('accounts').upsert(accounts.map(clean)).select()
  if (error) throw error
  return (data as Account[]).map((a) => ({ ...a, due_day: num(a.due_day) }))
}

export async function deletePeople(ids: string[]): Promise<void> {
  const { error } = await supabase.from('people').delete().in('id', ids)
  if (error) throw error
}

export async function deleteAccounts(ids: string[]): Promise<void> {
  const { error } = await supabase.from('accounts').delete().in('id', ids)
  if (error) throw error
}
