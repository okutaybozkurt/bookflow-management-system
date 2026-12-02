'use client'

import { useEffect } from 'react'
import CustomerHeader from './CustomerHeader'
import BooksGrid from './BooksGrid'
import CartPage from './CartPage'
import FavoritesPage from './FavoritesPage'
import BookDetailPage from './BookDetailPage'
import ProfilePage from './ProfilePage'
import BackToTop from './BackToTop'
import { CatalogFilterProvider } from './CatalogFilter'
import Footer from '@/components/Footer'
import AuthModal from '@/components/AuthModal'
import { useApp } from '@/lib/store'

export default function CustomerPage() {
  const { customerView, selectedBook, isAuthModalOpen, setAuthModalOpen } = useApp()

  // Sayfa (veya detaydaki kitap) değişince en üstten başlanır.
  const selectedId = customerView === 'book-detail' ? selectedBook?.id : undefined
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [customerView, selectedId])

  const renderView = () => {
    switch (customerView) {
      case 'cart': return <CartPage />
      case 'favorites': return <FavoritesPage />
      case 'book-detail': return <BookDetailPage />
      case 'profile': return <ProfilePage />
      default: return <BooksGrid />
    }
  }

  return (
    <CatalogFilterProvider>
      <div className="min-h-screen bg-background flex flex-col">
        <CustomerHeader />
        <main className="flex-1">
          {renderView()}
        </main>
        <Footer />
        <BackToTop />

        {/* Root level Auth Modal to prevent z-index issues */}
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setAuthModalOpen(false)}
        />
      </div>
    </CatalogFilterProvider>
  )
}
