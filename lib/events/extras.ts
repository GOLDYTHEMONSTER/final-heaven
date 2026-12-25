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
}

export const EVENT_EXTRAS: Record<string, EventExtras> = {
  // 28 Dec 2026, Lucid Lounge, Uptown Mall, Barnawa GRA, Kaduna. ₦5,000 a ticket, ₦4,000 for subscribers (owner, 30 Nov 2026).
  'for-cool-kids': {
    design: 'for-cool-kids',
    image: '/events/for-cool-kids/poster.jpg',
    instagram: 'f0rcoolkids',
    subscriberPrice: 4000,
    subscriberTickets: 2,
  },
}

export const eventExtras = (slug: string): EventExtras => EVENT_EXTRAS[slug] ?? {}

/** The subscriber offer on an event, or null when it has none. */
export function subscriberOffer(slug: string): { price: number; tickets: number } | null {
  const x = eventExtras(slug)
  return x.subscriberPrice ? { price: x.subscriberPrice, tickets: x.subscriberTickets ?? 2 } : null
}
