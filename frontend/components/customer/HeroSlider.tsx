'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Image from 'next/image'
import useEmblaCarousel from 'embla-carousel-react'
import {
  ChevronLeft, ChevronRight, Pause, Play, Sparkles, Star, TrendingUp, Truck, Library, LayoutGrid,
  type LucideIcon,
} from 'lucide-react'
import { useApp } from '@/lib/store'
import type { Book } from '@/lib/store/types'
import { cn } from '@/lib/utils'
import { useCatalogFilter } from './CatalogFilter'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, bestSellers, formatTL, newest, topRated } from './storeRules'

const AUTOPLAY_MS = 6000

interface SlideAction {
  label: string
  onClick: () => void
}

interface Slide {
  key: string
  eyebrow: string
  icon: LucideIcon
  title: string
  text: ReactNode
  covers: Book[]
  visual?: ReactNode
  primary: SlideAction
  secondary?: SlideAction
  /** Arka plan vurgusu (her slayt farklı ton). */
  glow: string
}

/**
 * Ana sayfa slider'ı. Slaytlar tamamen katalog/sepet verisinden üretilir:
 * çok satan (satış yoksa en yeni) kitap, en yüksek puanlı kitap, en kalabalık kategori
 * ve backend'deki gerçek kargo kuralı. Her düğme gerçek bir işlem yapar.
 */
export default function HeroSlider() {
  const { books, categories, cartItems, openBook, addToCart, addToast, setCustomerView } = useApp()
  const { showCatalog } = useCatalogFilter()

  const slides = useMemo<Slide[]>(() => {
    if (books.length === 0) return []
    const list: Slide[] = []
    const latest = newest(books)
    const activeCategories = new Set(books.map((b) => b.category)).size

    // 1) Karşılama: gerçek kitap ve kategori sayıları
    list.push({
      key: 'welcome',
      eyebrow: "KitapÜssü'ne Hoş Geldiniz",
      icon: Library,
      title: `${books.length} kitap, ${activeCategories} kategori seni bekliyor`,
      text: 'Aradığın kitabı bul, favorilerine ekle ve siparişini birkaç adımda tamamla.',
      covers: latest.slice(0, 3),
      primary: { label: 'Kitaplara Göz At', onClick: () => showCatalog('Hepsi') },
      glow: 'from-primary/40',
    })

    // 2) Çok satan kitap; henüz satış yoksa en son eklenen kitap
    const best = bestSellers(books)[0]
    const featured = best ?? latest[0]
    const canBuy = featured.stock > 0
    list.push({
      key: 'featured',
      eyebrow: best ? 'Çok Satan' : 'Yeni Eklendi',
      icon: best ? TrendingUp : Sparkles,
      title: featured.title,
      text: (
        <>
          <span className="font-semibold text-white">{featured.author}</span>
          {' · '}
          {best ? `${best.sold.toLocaleString('tr-TR')} adet satıldı` : 'Kataloğumuza en son eklenen kitap'}
          {' · '}
          <span className="font-semibold text-primary">{formatTL(featured.price)}</span>
        </>
      ),
      covers: [featured],
      primary: { label: 'Kitabı İncele', onClick: () => openBook(featured) },
      secondary: canBuy
        ? {
            label: 'Sepete Ekle',
            onClick: () => {
              addToCart(featured)
              addToast(`"${featured.title}" sepete eklendi!`, 'success')
            },
          }
        : undefined,
      glow: 'from-amber-500/40',
    })

    // 3) En yüksek puanlı kitap (yalnızca yorum almış kitaplar arasından)
    const rated = topRated(books)[0]
    if (rated && rated.id !== featured.id) {
      list.push({
        key: 'rated',
        eyebrow: 'Okurların Favorisi',
        icon: Star,
        title: rated.title,
        text: (
          <>
            <span className="font-semibold text-white">{rated.author}</span>
            {' · '}
            <span className="inline-flex items-center gap-1 align-middle">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="font-semibold text-white">{(rated.averageRating ?? 0).toFixed(1)}</span>
            </span>
            {` (${rated.reviewsCount.toLocaleString('tr-TR')} yorum)`}
          </>
        ),
        covers: [rated],
        primary: { label: 'Yorumları Gör', onClick: () => openBook(rated) },
        glow: 'from-yellow-400/30',
      })
    }

    // 4) Kategori vitrini: en çok aktif kitabı olan kategori
    const counts = new Map<string, number>()
    books.forEach((b) => counts.set(b.category, (counts.get(b.category) ?? 0) + 1))
    const [topCategory, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    if (topCategory && categories.some((c) => c.name === topCategory)) {
      list.push({
        key: 'category',
        eyebrow: 'Kategori Vitrini',
        icon: LayoutGrid,
        title: topCategory,
        text: `Bu kategoride ${topCount} kitap var. ${latest.filter((b) => b.category === topCategory).slice(0, 2).map((b) => b.title).join(', ')} ve daha fazlası.`,
        covers: latest.filter((b) => b.category === topCategory).slice(0, 3),
        primary: { label: 'Kategoriye Git', onClick: () => showCatalog(topCategory) },
        glow: 'from-sky-500/30',
      })
    }

    // 5) Kargo kuralı (backend ile aynı) ve kullanıcının gerçek sepet tutarı
    const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)
    const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100)
    list.push({
      key: 'shipping',
      eyebrow: 'Kargo Avantajı',
      icon: Truck,
      title: `${FREE_SHIPPING_THRESHOLD} TL ve üzeri siparişlerde kargo ücretsiz`,
      text:
        subtotal === 0
          ? `${FREE_SHIPPING_THRESHOLD} TL altındaki siparişlerde kargo ücreti ${formatTL(SHIPPING_FEE)}.`
          : remaining > 0
          ? `Sepetinizde ${formatTL(subtotal)} tutarında ürün var. Ücretsiz kargo için ${formatTL(remaining)} daha ekleyin.`
          : `Sepetiniz (${formatTL(subtotal)}) ücretsiz kargoya hak kazandı!`,
      covers: [],
      visual: (
        <div className="flex w-full max-w-xs flex-col items-center gap-4">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/15 ring-8 ring-primary/10 md:h-32 md:w-32">
            <Truck className="h-12 w-12 text-primary md:h-16 md:w-16" />
          </div>
          {subtotal > 0 && (
            <div className="w-full">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15" aria-hidden>
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1.5 text-center text-[11px] text-white/60">
                {formatTL(subtotal)} / {formatTL(FREE_SHIPPING_THRESHOLD)}
              </p>
            </div>
          )}
        </div>
      ),
      primary:
        subtotal > 0
          ? { label: 'Sepete Git', onClick: () => setCustomerView('cart') }
          : { label: 'Alışverişe Başla', onClick: () => showCatalog('Hepsi') },
      glow: 'from-emerald-500/30',
    })

    return list
  }, [books, categories, cartItems, openBook, addToCart, addToast, setCustomerView, showCatalog])

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, duration: 30 })
  const [selected, setSelected] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [paused, setPaused] = useState(false) // kullanıcı durdurdu
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!emblaApi) return
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap())
    onSelect()
    emblaApi.on('select', onSelect).on('reInit', onSelect)
    return () => {
      emblaApi.off('select', onSelect).off('reInit', onSelect)
    }
  }, [emblaApi])

  // Otomatik geçiş: fare üzerindeyken, klavye odağı içerideyken veya kullanıcı durdurduysa bekler.
  const autoplay = !hovered && !focused && !paused && !reducedMotion && slides.length > 1
  useEffect(() => {
    if (!emblaApi || !autoplay) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') emblaApi.scrollNext()
    }, AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [emblaApi, autoplay, selected])

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi])
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollPrev() }
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollNext() }
  }

  if (slides.length === 0) return null

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Öne çıkanlar"
      onKeyDown={onKeyDown}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false) }}
      className="relative mb-10 overflow-hidden rounded-3xl bg-foreground text-white shadow-xl shadow-black/10"
    >
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {slides.map((slide, i) => {
            const Icon = slide.icon
            const active = i === selected
            return (
              <div
                key={slide.key}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} / ${slides.length}: ${slide.eyebrow}`}
                aria-hidden={!active}
                inert={!active}
                className="relative min-w-0 shrink-0 grow-0 basis-full"
              >
                {/* Dekoratif ışık */}
                <div className={cn('pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-gradient-to-br to-transparent blur-3xl', slide.glow)} />
                <div className="pointer-events-none absolute -bottom-32 right-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

                <div className="relative grid min-h-[420px] grid-cols-1 items-center gap-6 px-6 pb-16 pt-8 md:min-h-[340px] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10 md:px-20 md:py-12">
                  {/* Metin */}
                  <div className="order-2 flex flex-col items-start gap-3 md:order-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-primary">
                      <Icon className="h-3.5 w-3.5" />
                      {slide.eyebrow}
                    </span>
                    <h2 className="line-clamp-3 md:line-clamp-2 text-2xl font-extrabold leading-tight md:text-4xl">{slide.title}</h2>
                    <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-white/70 md:text-base">{slide.text}</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={slide.primary.onClick}
                        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40"
                      >
                        {slide.primary.label}
                      </button>
                      {slide.secondary && (
                        <button
                          type="button"
                          onClick={slide.secondary.onClick}
                          className="rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
                        >
                          {slide.secondary.label}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Görsel: gerçek kitap kapakları */}
                  <div className="order-1 flex justify-center md:order-2">
                    {slide.visual ?? <CoverStack books={slide.covers} onOpen={openBook} />}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Kontroller */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={scrollPrev}
            aria-label="Önceki slayt"
            className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 md:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={scrollNext}
            aria-label="Sonraki slayt"
            className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 md:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={scrollPrev}
              aria-label="Önceki slayt"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 md:hidden"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => emblaApi?.scrollTo(i)}
                  aria-label={`${i + 1}. slayta git: ${s.eyebrow}`}
                  aria-current={i === selected}
                  className="group flex h-6 items-center"
                >
                  <span
                    className={cn(
                      'block h-2 rounded-full transition-all duration-300',
                      i === selected ? 'w-7 bg-primary' : 'w-2 bg-white/35 group-hover:bg-white/60'
                    )}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Otomatik geçişi başlat' : 'Otomatik geçişi durdur'}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/25"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={scrollNext}
              aria-label="Sonraki slayt"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 md:hidden"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/** 1-3 kapak; ortadaki öne çıkar. Kapağa tıklamak kitabı açar. */
function CoverStack({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  if (books.length === 0) return null
  const order = books.length === 3 ? [books[1], books[0], books[2]] : books
  return (
    <div className="flex items-end justify-center">
      {order.map((book, i) => {
        const center = books.length === 1 || (books.length === 3 && i === 1) || (books.length === 2 && i === 0)
        return (
          <button
            key={book.id}
            type="button"
            onClick={() => onOpen(book)}
            aria-label={`${book.title} kitabını aç`}
            className={cn(
              'relative shrink-0 overflow-hidden rounded-lg bg-white/10 shadow-2xl shadow-black/50 ring-1 ring-white/10 transition hover:-translate-y-1',
              center ? 'z-10 h-44 w-32 md:h-60 md:w-44' : 'h-36 w-24 opacity-80 md:h-48 md:w-36',
              books.length > 1 && !center && (i === 0 ? '-mr-6 -rotate-6' : '-ml-6 rotate-6')
            )}
          >
            <Image src={book.cover} alt="" fill className="object-cover" sizes="176px" />
          </button>
        )
      })}
    </div>
  )
}

/** Katalog yüklenirken slider yer tutucusu. */
/** Yükleme iskeleti (harici bileşene bağımlı değil). */
function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md', className)} />
}

export function HeroSliderSkeleton() {
  return (
    <div className="mb-10 grid min-h-[420px] grid-cols-1 items-center gap-6 rounded-3xl bg-foreground/90 px-6 py-8 md:min-h-[340px] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:px-20" aria-hidden>
      <div className="order-2 space-y-3 md:order-1">
        <Skeleton className="h-5 w-32 bg-white/10" />
        <Skeleton className="h-9 w-3/4 bg-white/10" />
        <Skeleton className="h-4 w-2/3 bg-white/10" />
        <Skeleton className="h-10 w-40 rounded-xl bg-white/10" />
      </div>
      <div className="order-1 flex justify-center md:order-2">
        <Skeleton className="h-44 w-32 bg-white/10 md:h-60 md:w-44" />
      </div>
    </div>
  )
}
