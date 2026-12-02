'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Check, Heart, ShoppingCart, Star } from 'lucide-react'
import { useApp } from '@/lib/store'
import type { Book } from '@/lib/store/types'
import { cn } from '@/lib/utils'
import { LOW_STOCK_LIMIT } from './storeRules'

interface BookCardProps {
  book: Book
  priority?: boolean
}

export default function BookCard({ book, priority }: BookCardProps) {
  const { addToCart, favoriteIds, toggleFavorite, openBook, addToast } = useApp()
  const [added, setAdded] = useState(false)

  // Puan ve yorum sayısı gerçek yorumlardan gelir (backend hesaplar).
  const rating: number = book.averageRating ?? 0
  const reviewCount: number = book.reviewsCount ?? 0

  const isFav = favoriteIds.has(book.id)
  const outOfStock = book.stock <= 0
  const lowStock = !outOfStock && book.stock <= LOW_STOCK_LIMIT

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (outOfStock) {
      addToast('Bu kitap şu an stokta yok.', 'error')
      return
    }
    addToCart(book)
    addToast(`"${book.title}" sepete eklendi!`, 'success')
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation()
    toggleFavorite(book.id)
  }

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={`${book.title}, ${book.author}`}
      onClick={() => openBook(book)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          openBook(book)
        }
      }}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-white transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg hover:shadow-black/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
    >
      {/* Cover */}
      <div className="relative aspect-[3/4] overflow-hidden bg-muted">
        <Image
          src={book.cover}
          alt={book.title}
          fill
          priority={priority}
          className={cn('object-cover transition-transform duration-300 group-hover:scale-105', outOfStock && 'grayscale-[60%] opacity-80')}
          sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
        />
        {/* Favorite button */}
        <button
          type="button"
          onClick={handleToggleFavorite}
          aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
          aria-pressed={isFav}
          className={cn(
            'absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition-all',
            isFav
              ? 'bg-primary text-white'
              : 'bg-white/90 text-muted-foreground hover:bg-primary hover:text-white'
          )}
        >
          <Heart className={cn('h-4 w-4', isFav && 'fill-current')} />
        </button>
        {/* Category badge */}
        <div className="absolute left-2 top-2 max-w-[calc(100%-3.5rem)] truncate rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-semibold text-white">
          {book.category}
        </div>
        {/* Stok rozeti (gerçek stok bilgisinden) */}
        {outOfStock && (
          <div className="absolute inset-x-0 bottom-0 bg-foreground/80 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-white">
            Tükendi
          </div>
        )}
        {lowStock && (
          <div className="absolute bottom-2 left-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
            Son {book.stock} adet
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">{book.title}</h3>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{book.author}</p>
        </div>

        {/* Rating */}
        <div className="flex items-center gap-1" aria-label={reviewCount > 0 ? `5 üzerinden ${rating.toFixed(1)} puan` : 'Henüz yorum yok'}>
          <div className="flex items-center gap-0.5" aria-hidden>
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={cn(
                  'h-3 w-3',
                  s <= Math.round(rating) ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/30'
                )}
              />
            ))}
          </div>
          <span className="text-[11px] text-muted-foreground">
            {reviewCount > 0 ? `${rating.toFixed(1)} (${reviewCount.toLocaleString('tr-TR')})` : 'Henüz yorum yok'}
          </span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <div className="whitespace-nowrap">
            <span className="text-base font-bold text-foreground">
              {book.price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
            </span>
            <span className="ml-0.5 text-xs text-muted-foreground">TL</span>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={outOfStock}
            aria-label={outOfStock ? 'Stokta yok' : `${book.title} kitabını sepete ekle`}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
              outOfStock
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : added
                ? 'bg-green-500 text-white'
                : 'bg-primary text-white hover:bg-primary/90'
            )}
          >
            {added ? <Check className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
            {outOfStock ? 'Stokta Yok' : added ? 'Eklendi!' : 'Sepete Ekle'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Katalog yüklenirken kart iskeleti. */
/** Yükleme iskeleti (harici bileşene bağımlı değil). */
function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md', className)} />
}

export function BookCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-white" aria-hidden>
      <Skeleton className="aspect-[3/4] rounded-none bg-muted" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-11/12 bg-muted" />
        <Skeleton className="h-3 w-2/3 bg-muted" />
        <Skeleton className="h-3 w-1/2 bg-muted" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-5 w-16 bg-muted" />
          <Skeleton className="h-7 w-24 rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  )
}
