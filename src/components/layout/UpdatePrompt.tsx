import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { RefreshCw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/components/ui/button'

const CHECK_EVERY_MS = 60 * 60 * 1000

/**
 * Service worker em modo "prompt": quando sai uma versão nova, aparece
 * "Nova versão disponível — atualizar". Nada recarrega sozinho no meio do uso.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return
      // procura atualização a cada hora e quando o app volta para a frente
      const check = () => {
        if (!navigator.onLine || registration.installing) return
        fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } })
          .then((r) => {
            if (r.status === 200) void registration.update()
          })
          .catch(() => {})
      }
      setInterval(check, CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    toast.success('Pronto para usar sem internet', {
      description: 'O FinanceMe abre e mostra seus dados mesmo offline.',
    })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          role="status"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border bg-popover p-3 pl-4 text-popover-foreground shadow-lift md:bottom-6"
        >
          <RefreshCw className="size-5 shrink-0 text-income-strong" aria-hidden />
          <p className="min-w-0 flex-1 text-sm font-medium">Nova versão disponível</p>
          <Button
            size="sm"
            onClick={() => {
              // garante o recarregamento mesmo na 1ª visita (quando o workbox não recarrega sozinho)
              navigator.serviceWorker?.addEventListener('controllerchange', () => window.location.reload(), { once: true })
              void updateServiceWorker(true)
            }}
          >
            Atualizar
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Agora não" onClick={() => setNeedRefresh(false)}>
            <X />
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
