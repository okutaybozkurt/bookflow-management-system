import type { Book } from '@/lib/store/types'

/**
 * Vitrin kuralları ve sıralama yardımcıları.
 * Kargo kuralı backend ile aynıdır (OrderService: 500 TL ve üzeri ücretsiz, altı 29,90 TL);
 * kesin tutarı her zaman backend hesaplar, burada yalnızca bilgilendirme amaçlı kullanılır.
 */
export const FREE_SHIPPING_THRESHOLD = 500
export const SHIPPING_FEE = 29.9
/** Bu adet ve altı "Son X adet" rozeti ile gösterilir. */
export const LOW_STOCK_LIMIT = 5

export const formatTL = (value: number) =>
  value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'

/** En yeni eklenen önce (veritabanı kimliği artan sırada verilir). */
export const byNewest = (a: Book, b: Book) => Number(b.id) - Number(a.id)

/** Yalnızca gerçekten satılmış kitaplar, satış adedine göre. */
export const bestSellers = (books: Book[]) =>
  books.filter((b) => b.sold > 0).sort((a, b) => b.sold - a.sold || byNewest(a, b))

/** Yalnızca yorum almış kitaplar, ortalama puana (eşitlikte yorum sayısına) göre. */
export const topRated = (books: Book[]) =>
  books
    .filter((b) => b.reviewsCount > 0 && b.averageRating !== null)
    .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || b.reviewsCount - a.reviewsCount)

export const newest = (books: Book[]) => [...books].sort(byNewest)
