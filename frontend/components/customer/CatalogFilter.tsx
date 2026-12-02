'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useApp } from '@/lib/store'

/** Vitrin kitap listesinin DOM kimliği (slider/raf/breadcrumb buraya kaydırır). */
export const CATALOG_ANCHOR = 'katalog'

interface CatalogFilterContextType {
  /** Seçili kategori adı; 'Hepsi' tüm kitaplar demektir. */
  activeCategory: string
  setActiveCategory: (category: string) => void
  /** Ana sayfaya döner, isteğe bağlı kategori seçer ve kitap listesine kaydırır. */
  showCatalog: (category?: string) => void
}

const CatalogFilterContext = createContext<CatalogFilterContextType | undefined>(undefined)

/**
 * Vitrin kategori filtresi. Ana sayfa, kitap detayı (breadcrumb) ve footer
 * aynı filtreyi kullanabilsin diye müşteri sayfası seviyesinde tutulur.
 */
export function CatalogFilterProvider({ children }: { children: ReactNode }) {
  const { setCustomerView } = useApp()
  const [activeCategory, setActiveCategory] = useState('Hepsi')

  const showCatalog = useCallback((category?: string) => {
    if (category) setActiveCategory(category)
    setCustomerView('home')
    // Görünüm değişince liste yeniden çizilir; bir sonraki karede kaydırılır.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.getElementById(CATALOG_ANCHOR)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    })
  }, [setCustomerView])

  return (
    <CatalogFilterContext.Provider value={{ activeCategory, setActiveCategory, showCatalog }}>
      {children}
    </CatalogFilterContext.Provider>
  )
}

export function useCatalogFilter() {
  const ctx = useContext(CatalogFilterContext)
  if (!ctx) throw new Error('useCatalogFilter, CatalogFilterProvider içinde kullanılmalı')
  return ctx
}
