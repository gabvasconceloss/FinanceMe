import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

const env = import.meta.env

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId)

/**
 * A configuração do Firebase é pública por natureza: quem protege os dados são as
 * regras de segurança do Firestore (firestore.rules), que só deixam cada usuário
 * ler e gravar em users/{seu uid}.
 */
export const app = initializeApp(
  isFirebaseConfigured
    ? config
    : { apiKey: 'missing', authDomain: 'missing.firebaseapp.com', projectId: 'missing', appId: 'missing' },
)

/** Sessão guardada no IndexedDB: continua logado ao reabrir o app, mesmo offline */
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
})

/**
 * Cache persistente: o app abre offline com os últimos dados e as gravações feitas
 * sem internet ficam guardadas no aparelho até sincronizar (mesmo se fechar o app).
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
})

/** Converte erros do Firebase em mensagens em português */
export function friendlyError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error ? String((error as { code: unknown }).code) : ''
  const msg =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'E-mail ou senha incorretos.'
    case 'auth/invalid-email':
      return 'E-mail inválido.'
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Espere alguns minutos e tente de novo.'
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com esse e-mail. Entre com ela ou use “Esqueci minha senha”.'
    case 'auth/weak-password':
      return 'Senha fraca: use pelo menos 6 caracteres.'
    case 'auth/admin-restricted-operation':
    case 'auth/operation-not-allowed':
      return 'A criação de contas está desativada no momento.'
    case 'auth/user-disabled':
      return 'Esta conta foi desativada.'
    case 'auth/network-request-failed':
    case 'unavailable':
      return 'Sem conexão com o servidor. Verifique sua internet.'
    case 'permission-denied':
      return 'Sem permissão para essa operação.'
    case 'resource-exhausted':
      return 'Limite diário do plano gratuito atingido. Tente amanhã.'
  }
  if (/failed to fetch|network|offline/i.test(msg)) return 'Sem conexão com o servidor. Verifique sua internet.'
  return msg || 'Algo deu errado. Tente de novo.'
}
