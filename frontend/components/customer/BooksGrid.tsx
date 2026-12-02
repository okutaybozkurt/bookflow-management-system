'use client'

import { useState, useMemo } from 'react'
import { ArrowUpDown } from 'lucide-react'
import { useApp } from '@/lib/store'
import BookCard from './BookCard'
import CategoryBar from './CategoryBar'

export default function BooksGrid() {
  const { books, catalogLoading, catalogError, refreshCatalog, catalogSearch, setCatalogSearch } = useApp()
  const [activeCategory, setActiveCategory] = useState('Hepsi')
  const [sortOption, setSortOption] = useState<'default' | 'price_asc' | 'price_desc' | 'popular' | 'rating'>('default')
  const [onlyInStock, setOnlyInStock] = useState(false)

  const term = catalogSearch.toLocaleLowerCase('tr-TR')
  const filteredBooks = useMemo(() => {
    let list = books.filter((book) =>
      (activeCategory === 'Hepsi' || book.category === activeCategory) &&
      (!term || [book.title, book.author, book.isbn ?? ''].some((v) => v.toLocaleLowerCase('tr-TR').includes(term))) &&
      (!onlyInStock || book.stock > 0)
    )

    if (sortOption === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price)
    } else if (sortOption === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price)
    } else if (sortOption === 'popular') {
      list = [...list].sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0))
    } else if (sortOption === 'rating') {
      list = [...list].sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))
    }

    return list
  }, [books, activeCategory, term, onlyInStock, sortOption])

  return (
    <section className="max-w-7xl mx-auto px-4 py-8">
      <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />
      
      {catalogSearch && (
        <div className="mb-6 flex items-center justify-between bg-primary/5 border border-primary/20 rounded-xl px-4 py-3">
          <p className="text-sm text-foreground">
            <strong>&quot;{catalogSearch}&quot;</strong> için {filteredBooks.length} sonuç bulundu
          </p>
          <button onClick={() => setCatalogSearch('')} className="text-sm font-semibold text-primary hover:underline">
            Aramayı temizle
          </button>
        </div>
      )}

      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-foreground text-white p-8 mb-8">
        <div className="relative z-10">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-2">Keşfet</p>
          <h2 className="text-2xl md:text-3xl font-bold mb-2">Kitap Dünyasına Hoş Geldiniz</h2>
          <p className="text-white/60 text-sm max-w-md">
            Binlerce kitap arasından aradığını bul, favorilerine ekle ve hemen sipariş ver.
          </p>
        </div>
        {/* Decorative */}
        <div className="absolute right-0 top-0 bottom-0 w-48 opacity-10 flex items-center justify-center text-9xl select-none pointer-events-none">
          📚
        </div>
      </div>

      {/* Section title & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 bg-primary rounded-full" />
          <h3 className="text-lg font-bold text-foreground">Kitaplar</h3>
          <span className="text-xs text-muted-foreground font-medium">({filteredBooks.length} kitap)</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Stok Filtresi */}
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none bg-white border border-border px-3 py-2 rounded-lg hover:border-primary/40 transition-colors">
            <input 
              type="checkbox" 
              checked={onlyInStock} 
              onChange={(e) => setOnlyInStock(e.target.checked)} 
              className="w-3.5 h-3.5 accent-[oklch(0.68_0.19_46)] rounded"
            />
            Sadece Stoktakiler
          </label>

          {/* Sıralama Menüsü */}
          <div className="flex items-center gap-1.5 bg-white border border-border rounded-lg px-2.5 py-1.5 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as any)}
              className="bg-transparent font-medium text-foreground outline-none cursor-pointer pr-1"
            >
              <option value="default">Varsayılan Sıralama</option>
              <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
              <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
              <option value="popular">En Çok Satanlar</option>
              <option value="rating">En Yüksek Puanlılar</option>
            </select>
          </div>
        </div>
      </div>

      {catalogLoading && <p className="py-12 text-center text-muted-foreground">Kitaplar yükleniyor...</p>}
      {catalogError && (
        <div className="py-8 text-center space-y-3">
          <p className="text-red-600 text-sm">{catalogError}</p>
          <button onClick={refreshCatalog} className="text-sm text-primary font-medium hover:underline">Tekrar dene</button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {filteredBooks.map((book, idx) => (
          <BookCard key={book.id} book={book} priority={idx < 2} />
        ))}
      </div>
      {!catalogLoading && !catalogError && filteredBooks.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">Seçili kategoride kitap bulunamadı.</p>
        </div>
      )}

      {/* More section */}
      {!catalogSearch && (<>
      <div className="mt-10 flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 bg-primary rounded-full" />
          <h3 className="text-lg font-bold text-foreground">Yeni Çıkanlar</h3>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {books.slice(0, 6).map((book) => (
          <BookCard key={'new-' + book.id} book={book} />
        ))}
      </div>
      </>)}
    </section>
  )
}
