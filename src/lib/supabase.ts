import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Cliente único do Supabase. Só a anon key (pública) fica no front:
 * a segurança vem das políticas de Row Level Security (user_id = auth.uid()).
 */
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'missing-anon-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'caixa-auth',
  },
})

/** Converte erros do Supabase/PostgREST em mensagens em português */
export function friendlyError(error: unknown): string {
  const msg =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : ''
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).'
  if (/signups? not allowed|signup is disabled/i.test(msg)) return 'Novos cadastros estão desativados.'
  if (/user already registered/i.test(msg)) return 'Já existe uma conta com esse e-mail.'
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Sem conexão com o servidor. Verifique sua internet.'
  if (/jwt expired/i.test(msg)) return 'Sua sessão expirou. Entre novamente.'
  if (/permission denied|row-level security/i.test(msg)) return 'Sem permissão para essa operação.'
  return msg || 'Algo deu errado. Tente de novo.'
}
