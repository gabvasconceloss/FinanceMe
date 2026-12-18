import { useEffect, useMemo, useRef } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import * as api from './api'
import { QK } from './api'
import { friendlyError } from '@/lib/firebase'
import type { Account, Entry, NewEntry, Person, Series } from '@/domain/types'
import { extendRecurring } from '@/domain/installments'
import { currentMonthKey } from '@/domain/months'

// ───────────── consultas ─────────────
// Os dados de um uso pessoal são pequenos (centenas de linhas/ano): carregamos tudo
// de uma vez (com atualização em tempo real) e derivamos meses, pessoas e faturas no front.

function useLive<T>(name: api.CollectionName) {
  const qc = useQueryClient()
  return useQuery<T[]>({
    queryKey: [name],
    queryFn: () => api.liveCollection<T>(name, qc),
    // a assinatura em tempo real mantém os dados sempre frescos
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export const useEntries = () => useLive<Entry>('entries')
export const usePeople = () => useLive<Person>('people')
export const useAccounts = () => useLive<Account>('accounts')
export const useSeries = () => useLive<Series>('series')

export function usePeopleMap() {
  const { data } = usePeople()
  return useMemo(() => new Map((data ?? []).map((p) => [p.id, p])), [data])
}

export function useAccountsMap() {
  const { data } = useAccounts()
  return useMemo(() => new Map((data ?? []).map((a) => [a.id, a])), [data])
}

// ───────────── mutações otimistas ─────────────

// O Firestore aplica a gravação no cache local na hora (e a guarda no aparelho se estiver
// offline), então a tela já reflete a mudança pelo listener. O "otimista" abaixo só deixa
// a resposta ainda mais imediata; em caso de erro, desfazemos.
// networkMode "always": a gravação vai para o cache local mesmo sem internet.
const ENTRY_MUTATION = ['entries-mutation']
const ALWAYS = 'always' as const

async function snapshot<T>(qc: QueryClient, key: readonly unknown[]) {
  await qc.cancelQueries({ queryKey: key })
  return qc.getQueryData<T>(key)
}

function onFail(qc: QueryClient, key: readonly unknown[], prev: unknown, err: unknown) {
  if (prev !== undefined) qc.setQueryData(key, prev)
  toast.error(friendlyError(err))
}

export function useUpdateEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ENTRY_MUTATION,
    networkMode: ALWAYS,
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Entry> }) => api.updateEntry(id, patch),
    onMutate: async ({ id, patch }) => {
      const prev = await snapshot<Entry[]>(qc, QK.entries)
      qc.setQueryData<Entry[]>(QK.entries, (old) => old?.map((e) => (e.id === id ? { ...e, ...patch } : e)))
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.entries, ctx?.prev, err),
  })
}

/** Atualiza vários lançamentos com patches diferentes (ex.: aplicar às próximas parcelas) */
export function useUpdateEntriesBatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ENTRY_MUTATION,
    networkMode: ALWAYS,
    mutationFn: async (items: { id: string; patch: Partial<Entry> }[]) => {
      for (const it of items) await api.updateEntry(it.id, it.patch)
    },
    onMutate: async (items) => {
      const prev = await snapshot<Entry[]>(qc, QK.entries)
      const map = new Map(items.map((i) => [i.id, i.patch]))
      qc.setQueryData<Entry[]>(QK.entries, (old) => old?.map((e) => (map.has(e.id) ? { ...e, ...map.get(e.id) } : e)))
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.entries, ctx?.prev, err),
  })
}

export function useInsertEntries() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ENTRY_MUTATION,
    networkMode: ALWAYS,
    mutationFn: async ({ entries, series }: { entries: (NewEntry & { id: string })[]; series?: Partial<Series>[] }) => {
      if (series?.length) await api.upsertSeries(series)
      return api.insertEntries(entries)
    },
    onMutate: async ({ entries, series }) => {
      const prev = await snapshot<Entry[]>(qc, QK.entries)
      const now = new Date().toISOString()
      qc.setQueryData<Entry[]>(QK.entries, (old) => [
        ...(old ?? []).filter((e) => !entries.some((n) => n.id === e.id)),
        ...entries.map((e) => ({ ...e, created_at: now, updated_at: now }) as Entry),
      ])
      if (series?.length) qc.setQueryData<Series[]>(QK.series, (old) => [...(old ?? []), ...(series as Series[])])
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.entries, ctx?.prev, err),
  })
}

export function useDeleteEntries() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ENTRY_MUTATION,
    networkMode: ALWAYS,
    mutationFn: (ids: string[]) => api.deleteEntries(ids),
    onMutate: async (ids) => {
      const prev = await snapshot<Entry[]>(qc, QK.entries)
      const set = new Set(ids)
      qc.setQueryData<Entry[]>(QK.entries, (old) => old?.filter((e) => !set.has(e.id)))
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.entries, ctx?.prev, err),
  })
}

export function useSavePerson() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: ALWAYS,
    mutationFn: async (p: Partial<Person> & { name: string }) => (await api.upsertPeople([p]))[0],
    onMutate: async (p) => {
      const prev = await snapshot<Person[]>(qc, QK.people)
      if (p.id) {
        qc.setQueryData<Person[]>(QK.people, (old) => {
          const exists = old?.some((x) => x.id === p.id)
          return exists ? old!.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : [...(old ?? []), p as Person]
        })
      }
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.people, ctx?.prev, friendlyUnique(err, 'pessoa')),
  })
}

export function useSaveAccount() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: ALWAYS,
    mutationFn: async (a: Partial<Account> & { name: string }) => (await api.upsertAccounts([a]))[0],
    onMutate: async (a) => {
      const prev = await snapshot<Account[]>(qc, QK.accounts)
      if (a.id) {
        qc.setQueryData<Account[]>(QK.accounts, (old) => {
          const exists = old?.some((x) => x.id === a.id)
          return exists ? old!.map((x) => (x.id === a.id ? { ...x, ...a } : x)) : [...(old ?? []), a as Account]
        })
      }
      return { prev }
    },
    onError: (err, _v, ctx) => onFail(qc, QK.accounts, ctx?.prev, friendlyUnique(err, 'conta')),
  })
}

function friendlyUnique(err: unknown, what: string) {
  const msg = friendlyError(err)
  return /duplicate key|unique/i.test(msg) ? `Já existe uma ${what} com esse nome.` : msg
}

/** Invalida tudo (após importação/restauração) */
export function useRefreshAll() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: QK.entries }),
      qc.invalidateQueries({ queryKey: QK.people }),
      qc.invalidateQueries({ queryKey: QK.accounts }),
      qc.invalidateQueries({ queryKey: QK.series }),
    ])
}

/**
 * Séries "repetir todo mês" sem fim: mantém sempre 12 meses à frente materializados.
 * Roda uma vez por sessão, quando os dados chegam e há conexão.
 */
export function useEnsureRecurring() {
  const { data: series } = useSeries()
  const { data: entries } = useEntries()
  const insert = useInsertEntries()
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !series || !entries || !navigator.onLine) return
    done.current = true
    const today = currentMonthKey()
    const missing = series.flatMap((s) =>
      extendRecurring(
        s,
        entries.filter((e) => e.series_id === s.id).map((e) => e.month),
        today,
      ),
    )
    if (missing.length) insert.mutate({ entries: missing })
  }, [series, entries, insert])
}

/** Exclui pessoa/conta: os lançamentos ficam, só perdem o vínculo */
export function useDeletePerson() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: ALWAYS,
    mutationFn: (id: string) =>
      api.deletePeople([id], qc.getQueryData<Entry[]>(QK.entries) ?? [], qc.getQueryData<Series[]>(QK.series) ?? []),
    onError: (err) => toast.error(friendlyError(err)),
  })
}

export function useDeleteAccount() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: ALWAYS,
    mutationFn: (id: string) =>
      api.deleteAccounts([id], qc.getQueryData<Entry[]>(QK.entries) ?? [], qc.getQueryData<Series[]>(QK.series) ?? []),
    onError: (err) => toast.error(friendlyError(err)),
  })
}
