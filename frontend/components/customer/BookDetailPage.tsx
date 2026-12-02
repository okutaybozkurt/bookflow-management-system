'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { ChevronRight, Heart, Home, LayoutGrid, ShoppingCart, Star, Hash, Layers, Truck } from 'lucide-react'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'
import BookShelf from './BookShelf'
import BookReviews from './BookReviews'
import { useCatalogFilter } from './CatalogFilter'
import { FREE_SHIPPING_THRESHOLD, LOW_STOCK_LIMIT, SHIPPING_FEE, formatTL } from './storeRules'

export default function BookDetailPage() {
  const { selectedBook, books, cartItems, setCustomerView, addToCart, favoriteIds, toggleFavorite, addToast } = useApp()
  const { showCatalog } = useCatalogFilter()
  const [addedToCart, setAddedToCart] = useState(false)

  // Seçili kitap yoksa ana sayfaya dönülür (render sırasında state değiştirilmez).
  useEffect(() => {
    if (!selectedBook) setCustomerView('home')
  }, [selectedBook, setCustomerView])

  if (!selectedBook) return null

  const book = selectedBook
  const isFav = favoriteIds.has(book.id)
  const related = books.filter((b) => b.category === book.category && b.id !== book.id).slice(0, 12)

  // Kargo bilgisi: backend kuralı (500 TL ve üzeri ücretsiz) + kullanıcının gerçek sepet tutarı
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal)
  const lowStock = book.stock > 0 && book.stock <= LOW_STOCK_LIMIT

  // Künye: yalnızca dolu alanlar gösterilir.
  const specs: [string, string | number | null][] = [
    ['Yayınevi', book.publisher],
    ['Çevirmen', book.translator],
    ['Orijinal Adı', book.originalTitle],
    ['ISBN', book.isbn ?? ''],
    ['Ürün Kodu', book.productCode],
    ['Dil', book.language],
    ['Sayfa Sayısı', book.pageCount],
    ['Boyut', book.dimensions ? `${book.dimensions} cm` : ''],
    ['Cilt Tipi', book.bindingType],
    ['Kağıt Cinsi', book.paperType],
    ['Yayın Yılı', book.publishedYear],
    ['İlk Baskı Yılı', book.firstEditionYear],
    ['Baskı Sayısı', book.editionNumber ? `${book.editionNumber}. Basım` : ''],
  ]
  const visibleSpecs = specs.filter(([, value]) => value !== null && value !== '')

  const rating = book.averageRating ?? 0
  const reviewCount = book.reviewsCount

  const handleAddToCart = () => {
    if (book.stock <= 0) {
      addToast('Bu kitap şu an stokta yok.', 'error')
      return
    }
    addToCart(book)
    addToast(`"${book.title}" sepete eklendi!`, 'success')
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  const handleToggleFavorite = () => {
    toggleFavorite(book.id) // giriş yoksa giriş penceresi açılır; sonuç bildirimi de store'dadır
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Breadcrumb: Ana Sayfa > Kategori > Kitap */}
      <nav aria-label="Konum" className="mb-6">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <li>
            <button
              type="button"
              onClick={() => showCatalog('Hepsi')}
              className="flex items-center gap-1.5 rounded-md px-1 hover:text-primary transition-colors"
            >
              <Home className="w-4 h-4" />
              Ana Sayfa
            </button>
          </li>
          <li aria-hidden><ChevronRight className="w-3.5 h-3.5" /></li>
          <li>
            <button
              type="button"
              onClick={() => showCatalog(book.category)}
              className="flex items-center gap-1.5 rounded-md px-1 hover:text-primary transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {book.category}
            </button>
          </li>
          <li aria-hidden><ChevronRight className="w-3.5 h-3.5" /></li>
          <li aria-current="page" className="max-w-[16rem] truncate font-medium text-foreground">{book.title}</li>
        </ol>
      </nav>

      {/* Main Layout */}
      <div className="flex flex-col md:flex-row gap-8 mb-12">
        {/* Cover */}
        <div className="shrink-0 flex justify-center md:justify-start">
          <div className="w-48 h-64 relative rounded-xl overflow-hidden shadow-lg bg-muted">
            <Image
              src={book.cover}
              alt={book.title}
              fill
              priority
              className="object-cover"
              sizes="192px"
            />
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 flex flex-col gap-4">
          <div>
            <button
              type="button"
              onClick={() => showCatalog(book.category)}
              title="Bu kategorideki tüm kitaplar"
              className="text-xs font-semibold text-primary uppercase tracking-widest bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-full transition-colors"
            >
              {book.category}
            </button>
            <h1 className="text-2xl font-bold text-foreground mt-3 leading-snug">{book.title}</h1>
            <p className="text-muted-foreground mt-1">{book.author}</p>
          </div>

          {/* Rating */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={cn('w-4 h-4', s <= Math.round(rating) ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground/30')}
                />
              ))}
            </div>
            <span className="text-sm font-semibold">{reviewCount > 0 ? rating.toFixed(1) : '–'}</span>
            <span className="text-sm text-muted-foreground">({reviewCount.toLocaleString('tr-TR')} yorum)</span>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-foreground">
              {book.price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-lg text-muted-foreground">TL</span>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">{book.description}</p>

          {/* Book details grid */}
          <div className="grid grid-cols-2 gap-3 text-sm">

            {book.isbn && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Hash className="w-4 h-4 shrink-0" />
                <span className="text-xs">{book.isbn}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-muted-foreground">
              <Layers className="w-4 h-4 shrink-0" />
              <span className={book.stock > 0 ? (lowStock ? 'text-red-600 font-semibold' : 'text-green-600 font-semibold') : 'text-red-500 font-semibold'}>
                {book.stock > 0 ? (lowStock ? `Son ${book.stock} adet!` : `${book.stock} adet stokta`) : 'Stok tükendi'}
              </span>
            </div>
          </div>

          {/* Kargo bilgisi */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">
            <Truck className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <p className="font-semibold text-emerald-800">
                Kargo: {FREE_SHIPPING_THRESHOLD} TL ve üzeri siparişlerde ücretsiz
              </p>
              <p className="text-xs text-emerald-700/80 mt-0.5">
                {cartSubtotal === 0
                  ? `${FREE_SHIPPING_THRESHOLD} TL altındaki siparişlerde kargo ücreti ${formatTL(SHIPPING_FEE)}.`
                  : remainingForFree > 0
                  ? `Sepetiniz ${formatTL(cartSubtotal)}; ücretsiz kargo için ${formatTL(remainingForFree)} daha ekleyin.`
                  : `Sepetiniz (${formatTL(cartSubtotal)}) ücretsiz kargoya hak kazandı.`}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 mt-2">
            <button
              onClick={handleAddToCart}
              disabled={book.stock === 0}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 font-bold py-3 rounded-xl transition-all text-sm',
                addedToCart
                  ? 'bg-green-500 text-white'
                  : book.stock === 0
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-primary hover:bg-primary/90 text-white'
              )}
            >
              <ShoppingCart className="w-4 h-4" />
              {addedToCart ? 'Sepete Eklendi!' : book.stock === 0 ? 'Stokta Yok' : 'Sepete Ekle'}
            </button>

            {(
              <button
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                aria-pressed={isFav}
                className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center border-2 transition-all',
                  isFav
                    ? 'border-primary bg-primary text-white'
                    : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
                )}
              >
                <Heart className={cn('w-5 h-5', isFav && 'fill-current')} />
              </button>
            )}
          </div>
        </div>
      </div>

      {visibleSpecs.length > 0 && (
        <section className="mb-12" aria-label="Kitap bilgileri">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1 h-6 bg-primary rounded-full" />
            <h2 className="text-lg font-bold text-foreground">Kitap Bilgileri</h2>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleSpecs.map(([label, value]) => (
              <div key={label} className="flex gap-4 rounded-lg border border-border bg-white px-4 py-3 text-sm">
                <dt className="w-32 shrink-0 font-bold text-foreground">{label}:</dt>
                <dd className="text-muted-foreground break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <BookReviews bookId={book.id} />

      {/* Related Books */}
      <div className="mt-12">
        <BookShelf
          title="Bu Kategorideki Diğer Kitaplar"
          subtitle={book.category}
          icon={LayoutGrid}
          books={related}
        />
      </div>
    </div>
  )
}
