// Discovery ranking: orders products for the homepage feed, the shop's
// "Featured" sort and the product page's rows (related, complete the look). Pure and deterministic for a given
// seed, so it runs the same on the server (/api/feed) and in the browser,
// and is unit-tested. Rule-based on purpose: every factor is a named weight.

import type { Product } from '@/lib/catalog'

/** What we know about a shopper's taste. Built in the browser from the local interest store; never stored server-side. */
export type FeedProfile = {
  /** Category -> affinity (any positive scale; normalised against the strongest). */
  categories: Record<string, number>
  /** Tag -> affinity, same scale rules. */
  tags: Record<string, number>
  /** Categories the shopper picked in "What are you into?". */
  picked: string[]
  /** Products the shopper has already opened, most recent last. */
  viewed: string[]
  /** Community hype score (0–100) by product id, while Hype is on. */
  hype?: Record<string, number>
}

/** sessionStorage key for the per-tab ranking seed, shared by the feed and the shop. */
export const FEED_SEED_KEY = 'fh-feed-seed'

export const EMPTY_PROFILE: FeedProfile = { categories: {}, tags: {}, picked: [], viewed: [] }

/** Every factor in one place, so the balance between them can be tuned. */
export const FEED_WEIGHTS = {
  /** Matches the categories the shopper browses. */
  category: 3,
  /** Category the shopper picked explicitly. */
  picked: 2.5,
  /** Shares style tags with what the shopper browses. */
  tags: 1.5,
  /** Marked new by the store. */
  isNew: 1.2,
  /** Added in the last RECENT_DAYS, fading with age. */
  recent: 0.8,
  /** Not opened yet, so the feed keeps showing something fresh. */
  unseen: 0.6,
  /** Can be bought now (or pre-ordered). */
  buyable: 1,
  /** Sold out or unavailable: still discoverable, but after everything buyable. */
  blocked: -6,
  /** Seeded random lift, so equal scores don't always fall the same way. */
  explore: 0.9,
  /** Penalty per same-category item among the last DIVERSITY_WINDOW picks. */
  sameCategory: 1.4,
  /** Community hype, scaled by the score (0–100): the most hyped gain this much. */
  communityHype: 2,
} as const

/** Hyping a product says more than opening it: it counts this many views, and fades over a month, not a week. */
export const HYPE_SIGNAL = { weight: 3, halfLifeDays: 30 }

/**
 * Categories that go with each other, for "Complete the look". Clothing pairs
 * with clothing and the pieces worn with it; gadgets with accessories.
 */
export const COMPLEMENTS: Record<string, string[]> = {
  'T-Shirts': ['Pants', 'Jackets', 'Hoodies', 'Pendants', 'Accessories'],
  Hoodies: ['Pants', 'T-Shirts', 'Pendants', 'Accessories'],
  Sweatshirts: ['Pants', 'T-Shirts', 'Pendants', 'Accessories'],
  Jackets: ['T-Shirts', 'Pants', 'Hoodies', 'Pendants'],
  Pants: ['T-Shirts', 'Hoodies', 'Jackets', 'Accessories'],
  Tracksuits: ['T-Shirts', 'Pendants', 'Accessories'],
  Sets: ['Pendants', 'Accessories', 'Grillz'],
  Ladies: ['Ladies', 'Accessories', 'Pendants'],
  Pendants: ['Grillz', 'T-Shirts', 'Hoodies', 'Accessories'],
  Grillz: ['Pendants', 'Accessories'],
  Accessories: ['Gadgets', 'Pendants', 'T-Shirts'],
  Gadgets: ['Accessories', 'Gadgets'],
  Cosplay: ['Accessories', 'Gadgets'],
}

const RECENT_DAYS = 60
const DIVERSITY_WINDOW = 3
/** A product added this recently counts as just in. */
export const FRESH_DAYS = 7
/** How many just-in products lead the first page of the feed. */
export const FRESH_SLOTS = 4
/** How many products ticked Trending in /studio lead the first page, ahead of the just-in ones (owner, 16 Nov: what we advertise; 3 for the console and two watches). */
export const PROMOTED_SLOTS = 3

/** A stable 0..1 value for a seed and an id (FNV-1a, then scaled). */
export function jitter(seed: number, id: string) {
  let h = 2166136261 ^ seed
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 100000) / 100000
}

/** The items in a random order that stays the same for the same seed (so a visit doesn't reshuffle on every render). */
export function shuffled<T extends { id: string }>(items: T[], seed: number): T[] {
  return [...items].sort((a, b) => jitter(seed, a.id) - jitter(seed, b.id) || (a.id < b.id ? -1 : 1))
}

const normalise = (m: Record<string, number>) => {
  const max = Math.max(0, ...Object.values(m))
  return (k: string) => (max > 0 ? Math.max(0, m[k] ?? 0) / max : 0)
}

/** How well one product fits the profile, before diversity. Higher is better. */
export function scoreProduct(p: Product, profile: FeedProfile, seed: number, now = Date.now()) {
  const w = FEED_WEIGHTS
  const cat = normalise(profile.categories)
  const tag = normalise(profile.tags)
  const tags = p.tags ?? []

  let score = w.category * cat(p.category)
  if (profile.picked.includes(p.category)) score += w.picked
  if (tags.length) score += w.tags * Math.min(1, tags.reduce((s, t) => s + tag(t), 0) / 2)
  if (p.isNew) score += w.isNew
  if (p.createdAt) {
    const days = (now - Date.parse(p.createdAt)) / 86_400_000
    if (days >= 0 && days < RECENT_DAYS) score += w.recent * (1 - days / RECENT_DAYS)
  }
  if (!profile.viewed.includes(p.id)) score += w.unseen
  const state = p.purchase?.state
  if (state === 'available' || state === 'preorder') score += w.buyable
  else if (state === 'sold_out' || state === 'paused' || state === 'unavailable') score += w.blocked
  const hype = profile.hype?.[p.id]
  if (hype) score += w.communityHype * Math.min(100, Math.max(0, hype)) / 100
  return score + w.explore * jitter(seed, p.id)
}

export type RankOptions = {
  seed: number
  /** Ids already shown in this session: never returned again. */
  exclude?: Iterable<string>
  /** Categories of the last few items already shown, so diversity carries across pages. */
  tail?: string[]
  limit?: number
  now?: number
  /**
   * Lead with up to PROMOTED_SLOTS products ticked Trending, then up to
   * FRESH_SLOTS added in the last FRESH_DAYS; both only if they can be bought,
   * ordered by fit when the shopper has interests (just-in otherwise newest
   * first). Only on a first page (nothing excluded), so later pages are
   * ranked as usual.
   */
  freshFirst?: boolean
}

const hasInterests = (p: FeedProfile) => Object.keys(p.categories).length > 0 || Object.keys(p.tags).length > 0 || p.picked.length > 0

/**
 * Orders products by score, then picks greedily so the same category doesn't
 * run on: each pick pays a penalty for every same-category item among the
 * last few. Excluded ids are skipped, so successive pages never repeat.
 */
export function rankProducts(products: Product[], profile: FeedProfile, opts: RankOptions): Product[] {
  const exclude = new Set(opts.exclude ?? [])
  const now = opts.now ?? Date.now()
  let pool = products
    .filter((p) => !exclude.has(p.id))
    .map((p) => ({ p, s: scoreProduct(p, profile, opts.seed, now) }))
  const limit = Math.min(opts.limit ?? pool.length, pool.length)
  const recent = [...(opts.tail ?? [])].slice(-DIVERSITY_WINDOW)
  const out: Product[] = []

  if (opts.freshFirst && exclude.size === 0) {
    const added = (p: Product) => Date.parse(p.createdAt ?? '') || 0
    const buyable = (p: Product) => p.purchase?.state === 'available' || p.purchase?.state === 'preorder'
    const lead = (picked: typeof pool) => {
      const ids = new Set(picked.map(({ p }) => p.id))
      pool = pool.filter(({ p }) => !ids.has(p.id))
      for (const { p } of picked) {
        out.push(p)
        recent.push(p.category)
        if (recent.length > DIVERSITY_WINDOW) recent.shift()
      }
    }
    lead(pool
      .filter(({ p }) => p.isTrending && buyable(p))
      .sort((a, b) => b.s - a.s)
      .slice(0, Math.min(PROMOTED_SLOTS, limit)))
    lead(pool
      .filter(({ p }) => now - added(p) < FRESH_DAYS * 86_400_000 && buyable(p))
      .sort(hasInterests(profile) ? (a, b) => b.s - a.s : (a, b) => added(b.p) - added(a.p))
      .slice(0, Math.max(0, Math.min(FRESH_SLOTS, limit - out.length))))
  }

  while (out.length < limit) {
    let best = -1
    let bestScore = -Infinity
    for (let i = 0; i < pool.length; i++) {
      const same = recent.filter((c) => c === pool[i].p.category).length
      const s = pool[i].s - FEED_WEIGHTS.sameCategory * same
      if (s > bestScore || (s === bestScore && pool[i].p.id < pool[best].p.id)) { best = i; bestScore = s }
    }
    const [{ p }] = pool.splice(best, 1)
    out.push(p)
    recent.push(p.category)
    if (recent.length > DIVERSITY_WINDOW) recent.shift()
  }
  return out
}

/** The shape of the browser's interest store that a profile is built from. */
export type InterestSignals = {
  viewedProducts: { productId: string; category: string; tags: string[]; viewedAt: number }[]
  favoritedCategories: string[]
  cartAdditions: string[]
  pickedCategories?: string[]
  /** Products this shopper hyped. */
  hypedProducts?: { productId: string; category: string; tags: string[]; at: number }[]
}

/**
 * Turns browsing history into a compact profile. Recent views count more
 * (half-life a week); a category opened often counts more; a hype counts as
 * several views and fades slower (HYPE_SIGNAL); favourite categories (from
 * browsing a category) add a little.
 */
export function buildProfile(s: InterestSignals, now = Date.now()): FeedProfile {
  const categories: Record<string, number> = {}
  const tags: Record<string, number> = {}
  for (const v of s.viewedProducts.slice(-50)) {
    const weight = Math.pow(0.5, Math.max(0, now - v.viewedAt) / (7 * 86_400_000))
    categories[v.category] = (categories[v.category] ?? 0) + weight
    for (const t of v.tags ?? []) tags[t] = (tags[t] ?? 0) + weight
  }
  for (const h of (s.hypedProducts ?? []).slice(-30)) {
    const weight = HYPE_SIGNAL.weight * Math.pow(0.5, Math.max(0, now - h.at) / (HYPE_SIGNAL.halfLifeDays * 86_400_000))
    categories[h.category] = (categories[h.category] ?? 0) + weight
    for (const t of h.tags ?? []) tags[t] = (tags[t] ?? 0) + weight
  }
  for (const c of s.favoritedCategories) categories[c] = (categories[c] ?? 0) + 0.5
  const top = (m: Record<string, number>, n: number) =>
    Object.fromEntries(Object.entries(m).sort(([, a], [, b]) => b - a).slice(0, n).map(([k, v]) => [k, +v.toFixed(3)]))
  return {
    categories: top(categories, 12),
    tags: top(tags, 16),
    picked: (s.pickedCategories ?? []).slice(0, 12),
    viewed: s.viewedProducts.slice(-30).map((v) => v.productId),
  }
}
