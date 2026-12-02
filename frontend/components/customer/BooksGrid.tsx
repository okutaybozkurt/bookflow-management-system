'use client'

import { useMemo, useState } from 'react'
import { ArrowDownUp, SearchX, Sparkles, Star, TrendingUp, X } from 'lucide-react'
import { useApp } from '@/lib/store'
import type { Book } from '@/lib/store/types'
import BookCard, { BookCardSkeleton } from './BookCard'
import BookShelf from './BookShelf'
import CategoryBar from './CategoryBar'
import HeroSlider, { HeroSliderSkeleton } from './HeroSlider'
import { CATALOG_ANCHOR, useCatalogFilter } from './CatalogFilter'
import { bestSellers, byNewest, newest, topRated } from './storeRules'

type SortKey = 'default' | 'price-asc' | 'price-desc' | 'rating' | 'sold' | 'newest'

const SORTS: { value: SortKey; label: string; compare?: (a: Book, b: Book) => number }[] = [
  { value: 'default', label: 'Önerilen' },
  { value: 'newest', label: 'En Yeni', compare: byNewest },
  { value: 'sold', label: 'Çok Satanlar', compare: (a, b) => b.sold - a.sold },
  { value: 'rating', label: 'En Yüksek Puan', compare: (a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || b.reviewsCount - a.reviewsCount },
  { value: 'price-asc', label: 'Fiyat: Düşükten Yükseğe', compare: (a, b) => a.price - b.price },
  { value: 'price-desc', label: 'Fiyat: Yüksekten Düşüğe', compare: (a, b) => b.price - a.price },
]

const SHELF_SIZE = 10

export default function BooksGrid() {
  const { books, catalogLoading, catalogError, refreshCatalog, catalogSearch, setCatalogSearch } = useApp()
  const { activeCategory, setActiveCategory } = useCatalogFilter()
  const [sort, setSort] = useState<SortKey>('default')
  const [onlyInStock, setOnlyInStock] = useState(false)

  const term = catalogSearch.toLocaleLowerCase('tr-TR')
  const filteredBooks = useMemo(() => {
    const list = books.filter((book) =>
      (activeCategory === 'Hepsi' || book.category === activeCategory) &&
      (!term || [book.title, book.author, book.isbn ?? '', book.publisher].some((v) => v.toLocaleLowerCase('tr-TR').includes(term))) &&
      (!onlyInStock || book.stock > 0)
    )
    const compare = SORTS.find((s) => s.value === sort)?.compare
    return compare ? [...list].sort(compare) : list
  }, [books, activeCategory, term, sort, onlyInStock])

  // Raflar: yalnızca gerçek veriden; satış/yorum yoksa ilgili raf gösterilmez.
  const shelves = useMemo(() => [
    { key: 'best', title: 'Çok Satanlar', subtitle: 'Gerçek sipariş adetlerine göre', icon: TrendingUp, books: bestSellers(books).slice(0, SHELF_SIZE) },
    { key: 'new', title: 'Yeni Eklenenler', subtitle: 'Kataloğa en son eklenen kitaplar', icon: Sparkles, books: newest(books).slice(0, SHELF_SIZE) },
    { key: 'rated', title: 'En Beğenilenler', subtitle: 'Okur puanlarına göre', icon: Star, books: topRated(books).slice(0, SHELF_SIZE) },
  ].filter((s) => s.books.length > 0), [books])

  const isFiltered = Boolean(catalogSearch) || activeCategory !== 'Hepsi' || onlyInStock
  const showHome = !catalogSearch && !catalogError
  const sectionTitle = activeCategory === 'Hepsi' ? 'Tüm Kitaplar' : activeCategory

  const clearFilters = () => {
    setCatalogSearch('')
    setActiveCategory('Hepsi')
    setOnlyInStock(false)
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      {/* Slider: katalog yüklenirken iskelet */}
      {showHome && (catalogLoading ? <HeroSliderSkeleton /> : <HeroSlider />)}

      {/* Raflar yalnızca filtresiz ana sayfada */}
      {showHome && !catalogLoading && activeCategory === 'Hepsi' &&
        shelves.map((s) => <BookShelf key={s.key} title={s.title} subtitle={s.subtitle} icon={s.icon} books={s.books} />)}

      <div id={CATALOG_ANCHOR} className="scroll-mt-36 md:scroll-mt-24">
        <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />

        {catalogSearch && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
            <p className="text-sm text-foreground">
              <strong>&quot;{catalogSearch}&quot;</strong> için {filteredBooks.length} sonuç bulundu
            </p>
            <button onClick={() => setCatalogSearch('')} className="shrink-0 text-sm font-semibold text-primary hover:underline">
              Aramayı temizle
            </button>
          </div>
        )}

        {/* Başlık + sıralama */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-6 w-1 rounded-full bg-primary" />
            <h3 className="text-lg font-bold text-foreground">{sectionTitle}</h3>
            {!catalogLoading && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {filteredBooks.length} kitap
              </span>
            )}
            {activeCategory !== 'Hepsi' && (
              <button
                type="button"
                onClick={() => setActiveCategory('Hepsi')}
                className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground transition hover:border-primary hover:text-primary"
                aria-label="Kategori filtresini kaldır"
              >
                <X className="h-3 w-3" /> Filtreyi kaldır
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer select-none items-center gap-2 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="h-3.5 w-3.5 accent-[oklch(0.68_0.19_46)]"
            />
            Sadece Stoktakiler
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowDownUp className="h-3.5 w-3.5" />
            <span className="sr-only sm:not-sr-only">Sırala:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          </div>
        </div>

        {catalogError && (
          <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 py-8 text-center">
            <p className="text-sm text-red-600">{catalogError}</p>
            <button onClick={refreshCatalog} className="text-sm font-medium text-primary hover:underline">Tekrar dene</button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {catalogLoading
            ? Array.from({ length: 12 }, (_, i) => <BookCardSkeleton key={i} />)
            : filteredBooks.map((book, idx) => <BookCard key={book.id} book={book} priority={idx < 2} />)}
        </div>

        {!catalogLoading && !catalogError && filteredBooks.length === 0 && (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <SearchX className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <h4 className="font-bold text-foreground">Kitap bulunamadı</h4>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {books.length === 0
                  ? 'Vitrinde henüz kitap yok.'
                  : catalogSearch
                  ? `"${catalogSearch}" ${activeCategory !== 'Hepsi' ? `aramasına ${activeCategory} kategorisinde` : 'aramasına'} uyan kitap yok. Farklı bir kelime deneyin.`
                  : 'Seçili kategoride kitap bulunamadı.'}
              </p>
            </div>
            {isFiltered && books.length > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary/90"
              >
                Tüm Kitapları Göster
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
