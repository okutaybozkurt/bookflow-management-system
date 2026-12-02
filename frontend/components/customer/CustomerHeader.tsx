'use client'

import { useEffect, useState } from 'react'
import { ShoppingCart as CartIcon, Heart as HeartIcon, User as UserIcon, LogOut as LogOutIcon, BookOpen as BookOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'
import AdvancedSearch from './AdvancedSearch'
import { useCatalogFilter } from './CatalogFilter'

/** Başlıktaki ikonlu düğmeler: dar ekranda yalnızca ikon, genişte ikon + etiket. */
const navBtn = 'relative flex flex-col items-center gap-0.5 px-2 sm:px-3 py-1 rounded-md transition-colors group'
const navLabel = 'hidden sm:block text-[10px] text-muted-foreground group-hover:text-primary'
const countBadge = 'absolute top-0 right-0.5 sm:right-2 min-w-4 h-4 px-1 bg-primary text-white text-[9px] font-bold rounded-full flex items-center justify-center'

export default function CustomerHeader() {
  const { userRole, logout, cartItems, favoriteIds, userName, customerView, setCustomerView, setIsAdminView, setAuthModalOpen, setCatalogSearch } = useApp()
  const { setActiveCategory } = useCatalogFilter()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const isLoggedIn = userRole !== 'guest'
  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)

  // Logo: filtreleri sıfırlayıp ana sayfanın en üstüne döner.
  const goHome = () => {
    setCatalogSearch('')
    setActiveCategory('Hepsi')
    setCustomerView('home')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeCls = (view: string) => (customerView === view ? 'bg-primary/10 [&_svg]:text-primary [&>span:last-child]:text-primary' : 'hover:bg-muted')

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-white/85 backdrop-blur-md transition-shadow',
        scrolled ? 'border-border shadow-sm shadow-black/5' : 'border-transparent'
      )}
    >
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo */}
        <button onClick={goHome} aria-label="KitapÜssü ana sayfa" className="flex items-center gap-2 group shrink-0">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
            <BookOpenIcon className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Kitap<span className="text-primary">Üssü</span>
          </span>
        </button>

        {/* Search (geniş ekran) */}
        <div className="flex-1 max-w-xl hidden md:block">
          <AdvancedSearch />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Cart (Always Visible) */}
          <button
            onClick={() => setCustomerView('cart')}
            aria-label={`Sepetim${cartCount > 0 ? ` (${cartCount} ürün)` : ''}`}
            className={cn(navBtn, activeCls('cart'))}
          >
            <CartIcon className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
            {cartCount > 0 && <span className={countBadge}>{cartCount}</span>}
            <span className={navLabel}>Sepetim</span>
          </button>

          {!isLoggedIn ? (
            <Button onClick={() => setAuthModalOpen(true)} className="rounded-xl px-4 sm:px-6 font-bold shadow-lg shadow-primary/20 h-10">
              Giriş Yap
            </Button>
          ) : (
            <div className="flex items-center gap-1">
              {/* Admin Panel Button (Only for Admins) */}
              {userRole === 'admin' && (
                <button
                  onClick={() => setIsAdminView(true)}
                  className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-md bg-primary/10 hover:bg-primary/20 text-primary transition-colors group"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    <span className="text-[10px] font-bold">ADM</span>
                  </div>
                  <span className="text-[10px] font-bold">Admin Panel</span>
                </button>
              )}

              {/* Profile */}
              <button
                onClick={() => setCustomerView('profile')}
                aria-label={`Hesabım: ${userName}`}
                className={cn(navBtn, activeCls('profile'))}
              >
                <UserIcon className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
                <span className={cn(navLabel, 'line-clamp-1 max-w-20')}>{userName}</span>
              </button>

              {/* Favorites (Only if logged in) */}
              {userRole !== 'admin' && (
                <>
                  <button
                    onClick={() => setCustomerView('favorites')}
                    aria-label={`Favoriler${favoriteIds.size > 0 ? ` (${favoriteIds.size})` : ''}`}
                    className={cn(navBtn, activeCls('favorites'))}
                  >
                    <HeartIcon className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
                    {favoriteIds.size > 0 && <span className={countBadge}>{favoriteIds.size}</span>}
                    <span className={navLabel}>Favoriler</span>
                  </button>

                  <button
                    onClick={logout}
                    aria-label="Çıkış yap"
                    className={cn(navBtn, 'hover:bg-red-50')}
                  >
                    <LogOutIcon className="w-5 h-5 text-muted-foreground group-hover:text-red-500" />
                    <span className={cn(navLabel, 'group-hover:text-red-500')}>Çıkış</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Search (mobil): dar ekranda arama ikinci satırda */}
      <div className="md:hidden px-4 pb-3">
        <AdvancedSearch />
      </div>
    </header>
  )
}
