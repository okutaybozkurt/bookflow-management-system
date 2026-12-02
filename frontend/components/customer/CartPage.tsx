'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, MapPin, Loader2, Ticket, X, CheckCircle2 } from 'lucide-react'
import { useApp } from '@/lib/store'
import { API_ERROR_EVENT, errorMessage, type ApiError, type ApiErrorEventDetail } from '@/lib/api'
import { couponsApi, type Coupon, type CouponPreview } from '@/lib/services'
import { useFieldErrors } from '@/lib/useFieldErrors'
import { FieldError, FormErrorSummary } from '@/components/FormErrors'
import { cn } from '@/lib/utils'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, formatTL } from './storeRules'

const CHECKOUT_FIELDS = ['address'] as const
const CHECKOUT_ALIASES = { shipping_address: 'address' } as const

export default function CartPage() {
  const { cartItems, removeFromCart, updateCartQty, setCustomerView, openBook, createOrder, userAddress, userRole, setAuthModalOpen, addToast } = useApp()
  const [address, setAddress] = useState(userAddress)
  const [submitting, setSubmitting] = useState(false)
  const fe = useFieldErrors({ fields: CHECKOUT_FIELDS, aliases: CHECKOUT_ALIASES, labels: { address: 'Teslimat Adresi' }, generalTitle: 'Sipariş oluşturulamadı' })

  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<CouponPreview | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([])

  useEffect(() => {
    if (userRole === 'guest') {
      setAvailableCoupons([])
      return
    }
    let active = true
    couponsApi.listAvailable()
      .then((list) => { if (active) setAvailableCoupons(list) })
      .catch(() => {})
    return () => { active = false }
  }, [userRole])

  // Profildeki adres sonradan yüklenirse (oturum geri yüklenirken) alan otomatik dolar.
  useEffect(() => { setAddress((prev) => prev || userAddress) }, [userAddress])

  // Ön izleme; kesin tutar backend tarafından hesaplanır (aynı kurallar: 500 TL üzeri kargo ücretsiz).
  // Kupon varsa indirim, kargo ve toplam doğrudan backend'in önizlemesinden gelir.
  const subtotal = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const discount = coupon?.discount ?? 0
  const shipping = coupon ? coupon.shipping_fee : (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE)
  const total = coupon ? coupon.total : subtotal + shipping

  const cartPayload = cartItems.map((i) => ({ book_id: i.id, quantity: i.quantity }))
  const cartKey = JSON.stringify(cartPayload)

  const applyCoupon = useCallback(async (code: string, silent = false): Promise<boolean> => {
    setCouponBusy(true)
    try {
      const preview = await couponsApi.preview(code, JSON.parse(cartKey))
      setCoupon(preview)
      setCouponError(null)
      if (!silent) addToast(`${preview.coupon.code} kuponu uygulandı.`, 'success')
      return true
    } catch (error) {
      setCoupon(null)
      setCouponError(errorMessage(error, 'Kupon uygulanamadı.'))
      return false
    } finally {
      setCouponBusy(false)
    }
  }, [cartKey, addToast])

  // Sepet değişince (adet, ürün) kuponun hâlâ geçerli olup olmadığı ve yeni indirim backend'den alınır.
  const appliedCode = coupon?.coupon.code
  useEffect(() => {
    if (appliedCode && cartItems.length > 0) applyCoupon(appliedCode, true)
    // yalnızca sepet içeriği değiştiğinde yeniden doğrula
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey])

  const handleApplyCoupon = async () => {
    const code = couponInput.trim()
    if (!code) { setCouponError('Lütfen bir kupon kodu girin.'); return }
    if (userRole === 'guest') {
      addToast('Kupon kullanmak için giriş yapın.', 'info')
      setAuthModalOpen(true)
      return
    }
    if (await applyCoupon(code)) setCouponInput('')
  }

  const removeCoupon = () => { setCoupon(null); setCouponError(null) }

  const handleCheckout = async () => {
    if (userRole === 'guest') {
      setAuthModalOpen(true)
      return
    }
    const clean = address.trim()
    const valid = fe.validate({
      address: !clean
        ? 'Teslimat adresi zorunludur.'
        : clean.length < 10
          ? 'Lütfen en az 10 karakterlik bir teslimat adresi girin.'
          : clean.length > 500 && 'Teslimat adresi en fazla 500 karakter olabilir.',
    })
    if (!valid) return

    // createOrder hatayı kendisi bildirir (toast); alan hatalarını formda da göstermek için
    // sipariş isteğinin API hatası olayla yakalanır.
    let failure: ApiError | null = null
    const onApiError = (e: Event) => {
      const { path, method, error } = (e as CustomEvent<ApiErrorEventDetail>).detail
      if (method === 'POST' && path === '/orders') failure = error
    }
    window.addEventListener(API_ERROR_EVENT, onApiError)
    setSubmitting(true)
    let ok = false
    try {
      ok = await createOrder(clean, coupon?.coupon.code)
    } finally {
      window.removeEventListener(API_ERROR_EVENT, onApiError)
      setSubmitting(false)
    }

    if (ok) removeCoupon()
    else if (coupon) await applyCoupon(coupon.coupon.code, true) // kupon sipariş anında geçersizleştiyse hata görünür

    if (failure) {
      // items.0.quantity gibi anahtarlar sepetteki kitabın adıyla özetlenir.
      fe.setFromError(failure, 'Sipariş oluşturulamadı.', {
        describe: (key, message) => {
          const index = Number(key.split('.')[1])
          const title = Number.isInteger(index) ? cartItems[index]?.title : undefined
          return title ? `${title}: ${message}` : message
        },
      })
    }
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
          <ShoppingBag className="w-9 h-9 text-muted-foreground" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-foreground mb-2">Sepetiniz boş</h2>
          <p className="text-muted-foreground text-sm">Beğendiğiniz kitapları sepete ekleyin.</p>
        </div>
        <button
          onClick={() => setCustomerView('home')}
          className="bg-primary hover:bg-primary/90 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors text-sm"
        >
          Alışverişe Devam Et
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Back */}
      <button
        onClick={() => setCustomerView('home')}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Alışverişe Devam Et
      </button>

      <h1 className="text-2xl font-bold text-foreground mb-6">
        Sepetim <span className="text-muted-foreground font-normal text-base">({cartItems.length} ürün)</span>
      </h1>

      {/* Free Shipping Progress Bar */}
      <div className="bg-white border border-border rounded-2xl p-4 mb-6 shadow-sm">
        <div className="flex items-center justify-between text-xs mb-2">
          {subtotal >= 500 ? (
            <span className="font-bold text-green-700 flex items-center gap-1.5">
              <span>🎉</span> Tebrikler! 500 TL limitini aştınız, kargonuz <strong>Ücretsiz!</strong>
            </span>
          ) : (
            <span className="text-muted-foreground">
              Ücretsiz kargo için sepetinize <strong className="text-primary font-bold">{(500 - subtotal).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</strong> değerinde daha ürün ekleyin!
            </span>
          )}
          <span className="font-bold text-foreground">{Math.min(100, Math.round((subtotal / 500) * 100))}%</span>
        </div>
        <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-500 rounded-full ${subtotal >= 500 ? 'bg-green-500' : 'bg-primary'}`}
            style={{ width: `${Math.min(100, (subtotal / 500) * 100)}%` }}
          />
        </div>
      </div>


      <div className="flex flex-col lg:flex-row gap-8">
        {/* Items & Payment */}
        <div className="flex-1 space-y-6">
          {/* Cart Items */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-2 text-sm font-bold text-foreground">
              <ShoppingBag className="w-4 h-4" />
              Ürün Listesi
            </div>
            {cartItems.map((item, index) => (
              <div key={item.id} className="bg-white border border-border rounded-xl p-4 flex gap-4">
                <button onClick={() => openBook(item)} className="shrink-0">
                  <div className="w-20 h-28 relative rounded-lg overflow-hidden bg-muted">
                    <Image
                      src={item.cover}
                      alt={item.title}
                      fill
                      priority={index === 0}
                      className="object-cover"
                      sizes="80px"
                    />
                  </div>
                </button>
   
                <div className="flex-1 flex flex-col gap-2 min-w-0">
                  <button
                    onClick={() => openBook(item)}
                    className="text-left font-semibold text-sm text-foreground hover:text-primary transition-colors line-clamp-2"
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-muted-foreground">{item.author}</p>
                  <p className="text-sm font-bold text-foreground">
                    {item.price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                  </p>
   
                  <div className="flex items-center justify-between mt-auto">
                    <div className="flex items-center border border-border rounded-lg overflow-hidden">
                      <button
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 h-8 flex items-center justify-center text-sm font-semibold border-x border-border">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
   
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-primary">
                        {(item.price * item.quantity).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                      </span>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Delivery Address */}
          <div className="bg-white border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 bg-muted/30 border-b border-border flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              <h2 className="font-bold text-foreground">Teslimat Adresi</h2>
            </div>
            <div ref={fe.containerRef} className="p-6 space-y-3">
              <FormErrorSummary summary={fe.summary} />
              <div>
                <label htmlFor={fe.inputId('address')} className={cn('mb-1.5 block text-xs font-semibold text-muted-foreground', fe.has('address') && 'text-destructive')}>
                  Açık adres *
                </label>
                <textarea
                  rows={3}
                  {...fe.fieldProps('address')}
                  value={address}
                  onChange={(e) => { setAddress(e.target.value); fe.clear('address') }}
                  placeholder="Mahalle, cadde/sokak, bina ve daire no, ilçe / il"
                  className={fe.fieldClass('address', 'w-full px-4 py-3 bg-muted/20 border border-border rounded-xl outline-none text-sm resize-none transition-colors focus:border-primary')}
                />
                <FieldError id={fe.errorId('address')} message={fe.error('address')} />
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Ödeme, teslimat sırasında yapılır. Bu uygulamada çevrimiçi ödeme entegrasyonu bulunmamaktadır.
              </p>
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:w-80 shrink-0">
          <div className="bg-white border border-border rounded-2xl p-6 sticky top-24 space-y-6 shadow-sm">
            <h2 className="font-bold text-lg text-foreground">Sipariş Özeti</h2>

            {/* Kupon kodu */}
            <div className="space-y-2">
              <label htmlFor="coupon-code" className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Ticket className="w-3.5 h-3.5 text-primary" /> İndirim kuponu
              </label>
              {coupon ? (
                <div className="flex items-center justify-between gap-2 bg-green-50 border border-green-200 rounded-xl px-3 py-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-sm font-bold text-green-800">
                      <CheckCircle2 className="w-4 h-4 shrink-0" /> {coupon.coupon.code}
                    </p>
                    {coupon.coupon.description && (
                      <p className="text-[10px] text-green-700 truncate">{coupon.coupon.description}</p>
                    )}
                  </div>
                  <button onClick={removeCoupon} aria-label="Kuponu kaldır" className="p-1 rounded-md text-green-800 hover:bg-green-100 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="coupon-code"
                    value={couponInput}
                    onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(null) }}
                    onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                    maxLength={30}
                    placeholder="Kupon kodunu girin"
                    className={`flex-1 min-w-0 px-3 py-2 bg-muted/20 border rounded-lg outline-none text-sm uppercase tracking-wide transition-colors ${couponError ? 'border-red-400' : 'border-border focus:border-primary'}`}
                  />
                  <button
                    onClick={handleApplyCoupon}
                    disabled={couponBusy}
                    className="px-3 py-2 bg-foreground hover:bg-foreground/90 disabled:opacity-60 text-background text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                  >
                    {couponBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Uygula
                  </button>
                </div>
              )}
              {!coupon && availableCoupons.length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">Kullanabileceğiniz kuponlar:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableCoupons.map((c) => {
                      const desc = c.description || (c.type === 'percent' ? `%${c.value} İndirim` : `${c.value} TL İndirim`)
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            setCouponInput(c.code)
                            applyCoupon(c.code)
                          }}
                          className="text-[11px] font-medium bg-muted/60 hover:bg-primary/10 hover:text-primary border border-border/80 px-2.5 py-1 rounded-md transition-colors text-left"
                        >
                          <strong className="font-bold">{c.code}</strong> <span className="text-muted-foreground">({desc})</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {couponError && <p role="alert" className="text-xs text-red-600">{couponError}</p>}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Ara Toplam</span>
                <span className="font-medium">{subtotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Kargo</span>
                <span className={shipping === 0 ? 'text-green-600 font-bold' : 'font-medium'}>
                  {shipping === 0 ? 'Ücretsiz' : formatTL(shipping)}
                </span>
              </div>
              {coupon && (
                <div className="flex justify-between text-green-700">
                  <span className="flex items-center gap-1"><Ticket className="w-3.5 h-3.5" />İndirim ({coupon.coupon.code})</span>
                  <span className="font-bold">-{discount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</span>
                </div>
              )}
              {shipping > 0 && (
                <p className="text-[10px] text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 leading-relaxed">
                  500 TL üzeri alışverişlerde kargo ücretsiz avantajından yararlanın!
                </p>
              )}
            </div>

            <div className="border-t border-border pt-4 flex justify-between items-center">
              <span className="font-bold text-foreground">Ödenecek Tutar</span>
              <span className="text-xl font-extrabold text-primary">
                {total.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
              </span>
            </div>

            <button
              onClick={handleCheckout}
              disabled={submitting}
              className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl transition-all shadow-lg shadow-primary/20 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
              {submitting ? 'Sipariş oluşturuluyor...' : 'Siparişi Tamamla'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
