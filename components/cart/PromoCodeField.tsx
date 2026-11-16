'use client'

import { useEffect, useState } from 'react'
import type { ServerQuote } from '@/lib/useQuote'

/**
 * The promo code box, in the cart and at checkout (Buy now skips the cart).
 * The code lives in the cart store; the server checks and applies it.
 */
export function PromoCodeField({ promoCode, setPromoCode, quote, className = '' }:
  { promoCode: string; setPromoCode: (code: string) => void; quote: ServerQuote | null; className?: string }) {
  const [input, setInput] = useState(promoCode)
  useEffect(() => setInput(promoCode), [promoCode])
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); setPromoCode(input.trim()) }}>
      <div className="flex space-x-2">
        <input
          type="text"
          placeholder="Promo code"
          aria-label="Promo code"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          maxLength={30}
          autoCapitalize="characters"
          className="min-w-0 flex-1 px-4 py-3 bg-final-gray border border-final-light-gray/30 rounded-lg text-final-off-white placeholder-final-off-white/50 focus:outline-none focus:border-final-accent transition-colors"
        />
        {promoCode ? (
          <button type="button" onClick={() => setPromoCode('')} className="px-4 py-3 border border-final-light-gray/30 text-final-off-white rounded-lg font-semibold">
            Remove
          </button>
        ) : (
          <button type="submit" disabled={!input.trim()} className="px-4 py-3 bg-final-accent text-final-black rounded-lg font-semibold transition-all duration-300 disabled:opacity-50">
            Apply
          </button>
        )}
      </div>
      {promoCode && quote?.promo && <p className="mt-2 text-sm text-green-400">{quote.promo.code} applied{quote.promo.description ? ` · ${quote.promo.description}` : ''}</p>}
      {promoCode && quote?.promoError && <p className="mt-2 text-sm text-red-400" role="alert">{quote.promoError}</p>}
    </form>
  )
}
