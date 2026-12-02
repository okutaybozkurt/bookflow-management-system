'use client'

import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import type { Book } from '@/lib/store/types'
import BookCard from './BookCard'

interface BookShelfProps {
  title: string
  subtitle?: string
  icon: LucideIcon
  books: Book[]
}

/** Yatay kaydırılabilir kitap rafı (sürükleme, oklar ve klavye ile). */
export default function BookShelf({ title, subtitle, icon: Icon, books }: BookShelfProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'start', dragFree: true, containScroll: 'trimSnaps' })
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  useEffect(() => {
    if (!emblaApi) return
    const update = () => {
      setCanPrev(emblaApi.canScrollPrev())
      setCanNext(emblaApi.canScrollNext())
    }
    update()
    emblaApi.on('select', update).on('reInit', update).on('scroll', update)
    return () => {
      emblaApi.off('select', update).off('reInit', update).off('scroll', update)
    }
  }, [emblaApi])

  const prev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi])
  const next = useCallback(() => emblaApi?.scrollNext(), [emblaApi])

  if (books.length === 0) return null

  return (
    <section
      className="mb-10"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') prev()
        if (e.key === 'ArrowRight') next()
      }}
    >
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold leading-tight text-foreground">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {(canPrev || canNext) && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={prev}
              disabled={!canPrev}
              aria-label={`${title}: geri kaydır`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-foreground transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              disabled={!canNext}
              aria-label={`${title}: ileri kaydır`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-foreground transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div ref={emblaRef} className="-my-2 overflow-hidden py-2">
        <div className="-ml-4 flex touch-pan-y">
          {books.map((book) => (
            <div key={book.id} className="min-w-0 shrink-0 grow-0 basis-[46%] pl-4 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6">
              <BookCard book={book} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
