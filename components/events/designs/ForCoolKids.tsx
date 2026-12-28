import { Modak, Space_Mono } from 'next/font/google'
import type { ReactNode } from 'react'
import css from './ForCoolKids.module.css'

// The poster's type: fat round letters, and a typewriter mono for the barcode and the receipt.
const display = Modak({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--fck-display' })
const mono = Space_Mono({ weight: ['400', '700'], subsets: ['latin'], display: 'swap', variable: '--fck-mono' })

/** A small seeded generator, so the barcode and the torn edges are the same on every render (no hydration drift). */
function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

/** Decorative bars (not a scannable code). */
function Barcode({ seed }: { seed: string }) {
  const rand = seeded(seed)
  const widths = [1, 1, 1, 2, 2, 3, 4]
  let x = 0
  let d = ''
  while (x < 190) {
    const bar = widths[Math.floor(rand() * widths.length)]
    d += `M${x} 0h${bar}v48h-${bar}z`
    x += bar + widths[Math.floor(rand() * 4)]
  }
  return (
    <svg className={css.barcode} viewBox={`0 0 ${x} 48`} preserveAspectRatio="none" aria-hidden focusable="false">
      <path d={d} fill="currentColor" shapeRendering="crispEdges" />
    </svg>
  )
}

/** The poster's green asterisk, as pixels, with its cyan and yellow misregistration. */
function PixelStar() {
  const n = 23
  const c = (n - 1) / 2
  const arms = [-90, -18, 54, 126, 198].map((deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)])
  const on = (x: number, y: number) => arms.some(([ax, ay]) => {
    const px = x - c
    const py = y - c
    const t = Math.max(0, Math.min(c - 0.5, px * ax + py * ay))
    return Math.hypot(px - ax * t, py - ay * t) < 2.35
  })
  let d = ''
  for (let y = 0; y < n; y++) {
    let x = 0
    while (x < n) {
      if (!on(x, y)) { x++; continue }
      const start = x
      while (x < n && on(x, y)) x++
      d += `M${start} ${y}h${x - start}v1h-${x - start}z`
    }
  }
  return (
    <svg className={css.star} viewBox="-1 -1 25 25" aria-hidden focusable="false" shapeRendering="crispEdges">
      {/* The offset sits on the group: the glitch animation sets the path's own transform. */}
      <g transform="translate(-0.7 0.2)"><path className={css.starCyan} d={d} fill="rgb(var(--cyan))" /></g>
      <g transform="translate(0.7 -0.2)"><path className={css.starYellow} d={d} fill="rgb(var(--yellow))" /></g>
      <path d={d} fill="rgb(var(--green))" />
      <path d="M10 15h1v3h-1zM11 16h1v4h-1zM12 15h1v2h-1z" fill="rgb(var(--pink))" />
    </svg>
  )
}

/** Pink halftone lettering: one line per span, its dot layers drawn by CSS from data-t. */
function Halftone({ as: Tag = 'h2', lines, className = '', id }: { as?: 'h1' | 'h2'; lines: string[]; className?: string; id?: string }) {
  // A space at the end of each line keeps the words apart for readers and search ("For Cool kids").
  return (
    <Tag id={id} className={`${css.halftone} ${className}`}>
      {lines.map((l, i) => <span key={l} data-t={l}>{l}{i < lines.length - 1 ? ' ' : ''}</span>)}
    </Tag>
  )
}

/** A torn paper edge, top and bottom, as a clip-path. */
function tornEdge(seed: string): string {
  const rand = seeded(seed)
  const steps = 48
  const top: string[] = []
  const bottom: string[] = []
  for (let i = 0; i <= steps; i++) {
    const x = ((i / steps) * 100).toFixed(2)
    top.push(`${x}% ${(rand() * 16).toFixed(1)}px`)
    bottom.push(`${x}% calc(100% - ${(rand() * 16).toFixed(1)}px)`)
  }
  return `polygon(${[...top, ...bottom.reverse()].join(', ')})`
}

export type ForCoolKidsProps = {
  title: string
  /** "Monday 28 December 2026" */
  day: string
  /** "7:00 pm" */
  time: string
  until: string | null
  place: string
  address: string
  description: string
  price: string | null
  subscriberPrice: string | null
  subscriberTickets: number
  /** The price from a certain time on the day ("6:30 pm"), while that's still ahead. */
  late: { price: string; from: string } | null
  status: string
  canBuy: boolean
  instagram: string | null
  /** The ticket picker, or why tickets can't be bought. */
  children: ReactNode
}

export function ForCoolKids(p: ForCoolKidsProps) {
  const ticker = ['For cool kids', 'Kaduna', '28.12', p.price ? `${p.price} ${p.late ? `until ${p.late.from}` : 'entry'}` : null, p.late ? `then ${p.late.price}` : null, p.subscriberPrice ? `${p.subscriberPrice} subs` : null]
    .filter(Boolean) as string[]
  const run = (key: string) => ticker.flatMap((t, i) => [<span key={`${key}${i}`}>{t}</span>, <span key={`${key}s${i}`} className={css.tickerStar}>✱</span>])

  return (
    <div className={`${css.page} ${display.variable} ${mono.variable}`}>
      <section className={css.hero} aria-labelledby="fck-title">
        <figure className={css.poster}>
          <picture>
            <source type="image/webp" srcSet="/events/for-cool-kids/poster-720.webp 720w, /events/for-cool-kids/poster-1200.webp 1200w" sizes="(min-width: 900px) 34rem, 100vw" />
            <img src="/events/for-cool-kids/poster.jpg" width={1080} height={1350} fetchPriority="high"
              alt={`${p.title} poster: ${p.day}, ${p.time}, ${[p.place, p.address].filter(Boolean).join(', ')}.${p.instagram ? ` @${p.instagram}` : ''}`} />
          </picture>
        </figure>

        <div className={css.stub}>
          <Barcode seed="for-cool-kids-2812" />
          <p className={css.date} aria-hidden>December-28</p>
          <PixelStar />
          <Halftone as="h1" id="fck-title" lines={['For', 'Cool kids']} className={css.title} />

          <dl className={css.receipt}>
            <div><dt>Date</dt><dd>{p.day}</dd></div>
            <div><dt>Time</dt><dd>{p.time}{p.until ? ` – ${p.until}` : ''}</dd></div>
            <div><dt>Where</dt><dd>{[p.place, p.address].filter(Boolean).join(', ')}</dd></div>
            {p.price && <div><dt>Entry</dt><dd>{p.price}{p.late ? ` until ${p.late.from}` : ''}</dd></div>}
            {p.late && <div><dt>After {p.late.from}</dt><dd>{p.late.price}</dd></div>}
            {p.subscriberPrice && (
              <div className={css.pinkRow}><dt>Subscribers</dt><dd>{p.subscriberPrice}{p.subscriberTickets > 1 ? ` · up to ${p.subscriberTickets}` : ''}</dd></div>
            )}
          </dl>
          {p.status && <p className={css.status}>{p.status}</p>}

          <div className={css.actions}>
            {p.canBuy && <a href="#tickets" className={css.cta}>Get tickets</a>}
            {p.instagram && (
              <a href={`https://www.instagram.com/${p.instagram}/`} target="_blank" rel="noopener noreferrer" className={css.handle}>@{p.instagram}</a>
            )}
          </div>
        </div>
      </section>

      <div className={css.ticker} aria-hidden>
        <div className={css.tickerTrack}>{run('a')}{run('b')}{run('c')}{run('d')}</div>
      </div>

      <section id="tickets" aria-labelledby="tickets-heading" className={css.tickets} style={{ clipPath: tornEdge('fck-tickets') }}>
        <div className="mx-auto max-w-6xl">
          <Halftone id="tickets-heading" lines={['Tickets']} className={css.ticketsHead} />
          {p.subscriberPrice && (
            <p className={css.ticketsLede}>
              On the Final Heaven list? You pay {p.subscriberPrice}. Not on it yet? Join when you check out.
            </p>
          )}
          <div className="mt-12">{p.children}</div>
        </div>
      </section>

      <section className={css.night} aria-labelledby="night-heading">
        <div>
          <h2 id="night-heading" className={css.nightLabel}>The night</h2>
          <p className={css.nightBody}>{p.description || `${p.title}. ${p.day}, ${p.place}.`}</p>
        </div>
        <dl className={css.receipt} style={{ marginTop: 0 }}>
          <div><dt>When</dt><dd>{p.day}</dd></div>
          <div><dt>From</dt><dd>{p.time}</dd></div>
          <div><dt>Where</dt><dd>{p.place}</dd></div>
          {p.address && <div><dt>Address</dt><dd>{p.address}</dd></div>}
        </dl>
      </section>
    </div>
  )
}
