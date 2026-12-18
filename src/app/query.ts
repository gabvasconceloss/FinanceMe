import { QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'

const DAY = 24 * 60 * 60 * 1000
const PERSIST_KEY = 'financeme-query-cache'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // mantém os dados por 30 dias para abrir offline
      gcTime: 30 * DAY,
      retry: (failureCount) => navigator.onLine && failureCount < 2,
      refetchOnWindowFocus: true,
      // offline: mostra o cache em vez de ficar "carregando"
      networkMode: 'offlineFirst',
    },
    mutations: {
      // offline: a mutação fica pausada e é enviada quando a conexão voltar
      networkMode: 'online',
    },
  },
})

/** Cache do TanStack Query salvo no IndexedDB */
export const persister = createAsyncStoragePersister({
  storage: {
    getItem: (key) => get<string>(key).then((v) => v ?? null),
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
  key: PERSIST_KEY,
  throttleTime: 1000,
})

export const PERSIST_MAX_AGE = 30 * DAY
/** troque quando o formato do cache mudar */
export const PERSIST_BUSTER = 'v1'

// cache da versão anterior (quando o app se chamava Caixa): não é mais lido
void del('caixa-query-cache').catch(() => {})

export async function clearPersistedCache() {
  await del(PERSIST_KEY)
}
