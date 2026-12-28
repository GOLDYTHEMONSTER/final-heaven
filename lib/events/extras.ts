// What some events have of their own, by slug: a page designed for them, a
// poster, a subscriber price. Pure, so the event page and the ticket picker can
// both read it. Renaming an event's slug in Studio drops its entry here, so
// change both together (docs/erp/08-events.md, "Events with their own page").

export type EventExtras = {
  /** A page designed for this event instead of the photo tunnel (app/events/[slug]). */
  design?: 'for-cool-kids'
  /** The event's image when Studio has none: link previews, /events and schema.org. */
  image?: string
  /** Instagram handle shown on the page, without the @. */
  instagram?: string
  /**
   * Subscribers pay this per ticket (whole naira): anyone whose email is on the
   * store's mailing list. It replaces early access codes on this event.
   */
  subscriberPrice?: number
  /** How many tickets a subscriber gets at that price, once per email per event. */
  subscriberTickets?: number
  /**
   * The price goes up to this (whole naira) at this instant, online and at the
   * gate. The first request after it raises the tiers themselves (loadPublicEvent),
   * so every price check, the checkout and the database agree.
   */
  latePrice?: { from: string; price: number }
}

export const EVENT_EXTRAS: Record<string, EventExtras> = {
  // 28 Dec 2026, Lucid Lounge, Uptown Mall, Barnawa GRA, Kaduna. ₦5,000 a ticket, ₦4,000 for subscribers (owner, 30 Nov 2026).
  'for-cool-kids': {
    design: 'for-cool-kids',
    image: '/events/for-cool-kids/poster.jpg',
    instagram: 'f0rcoolkids',
    subscriberPrice: 4000,
    subscriberTickets: 2,
    // 6:30 pm in Lagos on the day (owner, 28 Dec 2026).
    latePrice: { from: '2026-12-28T18:30:00+01:00', price: 6000 },
  },
}

export const eventExtras = (slug: string): EventExtras => EVENT_EXTRAS[slug] ?? {}

/** The late price of an event once it applies, or null: none, or not yet. */
export function latePriceNow(slug: string, now = new Date()): number | null {
  const late = eventExtras(slug).latePrice
  return late && now >= new Date(late.from) ? late.price : null
}

/** The late price while it's still ahead, so the page can say when it comes. */
export function latePriceAhead(slug: string, now = new Date()): { from: string; price: number } | null {
  const late = eventExtras(slug).latePrice
  return late && now < new Date(late.from) ? late : null
}

/** The subscriber offer on an event, or null when it has none. It ends with the late price: from then on everybody pays the same. */
export function subscriberOffer(slug: string, now = new Date()): { price: number; tickets: number } | null {
  const x = eventExtras(slug)
  return x.subscriberPrice ? { price: Math.max(x.subscriberPrice, latePriceNow(slug, now) ?? 0), tickets: x.subscriberTickets ?? 2 } : null
}
