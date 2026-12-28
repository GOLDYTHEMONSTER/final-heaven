import type { ReactNode } from 'react'
import { LogoMark } from '@/components/ui/LogoMark'

/**
 * The door's own screen, for helpers from outside: ticket check-in and nothing
 * else. No shop menu, no footer, no launch pop-up, and no link anywhere.
 */
export function DoorFrame({ who, children }: { who?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-final-black text-final-off-white">
      <header className="border-b border-final-off-white/10">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          <LogoMark size={26} priority />
          <p className="text-sm font-semibold">Ticket check-in</p>
          {who && <p className="ml-auto max-w-[45%] truncate text-xs text-final-muted">{who}</p>}
        </div>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-16 pt-6">{children}</main>
    </div>
  )
}
