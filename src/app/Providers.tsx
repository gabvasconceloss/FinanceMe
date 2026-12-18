import type { ReactNode } from 'react'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { ThemeProvider, useTheme } from './theme'
import { AuthProvider } from './auth'
import { UIProvider } from './ui'
import { UpdatePrompt } from '@/components/layout/UpdatePrompt'
import { PERSIST_BUSTER, PERSIST_MAX_AGE, persister, queryClient } from './query'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister, maxAge: PERSIST_MAX_AGE, buster: PERSIST_BUSTER }}
      >
        <AuthProvider>
          <UIProvider>
            {/* respeita prefers-reduced-motion em todas as animações do motion */}
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
            <ThemedToaster />
            <UpdatePrompt />
          </UIProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </ThemeProvider>
  )
}

function ThemedToaster() {
  const { resolved } = useTheme()
  return (
    <Toaster
      theme={resolved}
      position="top-center"
      offset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
      toastOptions={{
        classNames: {
          toast: '!rounded-2xl !border !bg-popover !text-popover-foreground !shadow-lift !font-sans',
          actionButton: '!rounded-lg !bg-primary !text-primary-foreground !font-medium !h-8 !px-3',
        },
      }}
    />
  )
}
