'use client'

import { useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, MessageSquare, Search, Star, Trash2, X } from 'lucide-react'
import { useApp } from '@/lib/store'
import { errorMessage } from '@/lib/api'
import { adminReviewsApi, type ReviewedBook } from '@/lib/services'
import { useAsync } from '@/lib/useAsync'
import { cn } from '@/lib/utils'
import ReportState from './ReportState'

type Tab = 'reviews' | 'books'

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function Stars({ value, className = 'w-3.5 h-3.5' }: { value: number; className?: string }) {
  return (
    <span className="inline-flex" aria-label={`${value} / 5 puan`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} className={cn(className, s <= Math.round(value) ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground/30')} />
      ))}
    </span>
  )
}

function Pager({ page, last, onChange }: { page: number; last: number; onChange: (p: number) => void }) {
  if (last <= 1) return null
  return (
    <div className="flex items-center justify-end gap-3 text-sm">
      <button onClick={() => onChange(Math.max(1, page - 1))} disabled={page === 1} aria-label="Önceki sayfa" className="p-2 border border-border rounded-lg disabled:opacity-40 hover:bg-muted"><ChevronLeft className="w-4 h-4" /></button>
      <span className="text-muted-foreground">Sayfa {page} / {last}</span>
      <button onClick={() => onChange(Math.min(last, page + 1))} disabled={page === last} aria-label="Sonraki sayfa" className="p-2 border border-border rounded-lg disabled:opacity-40 hover:bg-muted"><ChevronRight className="w-4 h-4" /></button>
    </div>
  )
}

export default function AdminYorumlar() {
  const { addToast } = useApp()
  const [tab, setTab] = useState<Tab>('reviews')
  const [busyId, setBusyId] = useState<number | null>(null)

  // Yorumlar sekmesi
  const [search, setSearch] = useState('')
  const [rating, setRating] = useState('')
  const [bookFilter, setBookFilter] = useState<{ id: number; title: string } | null>(null)
  const [page, setPage] = useState(1)

  // Kitaplara göre sekmesi
  const [bookSearch, setBookSearch] = useState('')
  const [bookPage, setBookPage] = useState(1)

  const summary = useAsync(() => adminReviewsApi.summary(), [])
  const reviews = useAsync(
    () => adminReviewsApi.list({ search: search.trim() || undefined, rating: rating ? Number(rating) : undefined, book_id: bookFilter?.id, page }),
    [search, rating, bookFilter?.id, page],
  )
  const books = useAsync(
    () => adminReviewsApi.books({ search: bookSearch.trim() || undefined, page: bookPage }),
    [bookSearch, bookPage],
  )

  const s = summary.data
  const maxDist = s ? Math.max(1, ...Object.values(s.distribution)) : 1

  const remove = async (id: number, who: string) => {
    if (!confirm(`${who} kullanıcısının yorumu kalıcı olarak silinsin mi? Kitabın ortalama puanı güncellenir.`)) return
    setBusyId(id)
    try {
      await adminReviewsApi.remove(id)
      addToast('Yorum silindi.', 'success')
      await Promise.all([reviews.reload(), summary.reload(), books.reload()])
    } catch (error) {
      addToast(errorMessage(error, 'Yorum silinemedi.'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const showBookReviews = (b: ReviewedBook) => {
    setBookFilter({ id: b.id, title: b.title })
    setSearch(''); setRating(''); setPage(1)
    setTab('reviews')
  }

  const rows = reviews.data?.data ?? []
  const bookRows = books.data?.data ?? []

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Yorumlar</h1>
        <p className="text-sm text-muted-foreground">Müşterilerin kitaplara bıraktığı puan ve yorumlar</p>
      </div>

      {/* Özet */}
      <ReportState loading={summary.loading} error={summary.error} />
      {s && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-4 lg:col-span-1">
            {[
              { label: 'Toplam Yorum', value: s.total.toLocaleString('tr-TR'), icon: MessageSquare, color: 'bg-primary/10 text-primary' },
              { label: 'Ortalama Puan', value: s.average_rating !== null ? `${s.average_rating.toFixed(2)} / 5` : '—', icon: Star, color: 'bg-yellow-100 text-yellow-600' },
              { label: 'Yorum Alan Kitap', value: s.books_reviewed.toLocaleString('tr-TR'), icon: BookOpen, color: 'bg-blue-100 text-blue-600' },
            ].map((c) => {
              const Icon = c.icon
              return (
                <div key={c.label} className="bg-white rounded-xl border border-border p-4 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}><Icon className="w-5 h-5" /></div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground font-medium">{c.label}</p>
                    <p className="text-lg font-bold text-foreground truncate">{c.value}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="bg-white rounded-xl border border-border p-5 lg:col-span-2">
            <h3 className="font-semibold text-foreground text-sm mb-3">Puan Dağılımı</h3>
            <ul className="space-y-2">
              {[5, 4, 3, 2, 1].map((r) => {
                const count = s.distribution[String(r)] ?? 0
                return (
                  <li key={r} className="flex items-center gap-3 text-xs">
                    <button
                      onClick={() => { setRating(String(r)); setBookFilter(null); setPage(1); setTab('reviews') }}
                      className="w-12 flex items-center gap-1 font-semibold text-foreground hover:text-primary"
                      aria-label={`${r} yıldızlı yorumları göster`}
                    >
                      {r} <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    </button>
                    <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(count / maxDist) * 100}%` }} />
                    </div>
                    <span className="w-8 text-right text-muted-foreground">{count}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Sekmeler */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        {([['reviews', 'Tüm Yorumlar'], ['books', 'Kitaplara Göre']] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold transition-all', tab === id ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:bg-muted')}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'reviews' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder="Kitap, müşteri veya yorum ara..."
                className="pl-9 pr-4 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary w-72"
              />
            </div>
            <select
              value={rating}
              onChange={(e) => { setRating(e.target.value); setPage(1) }}
              aria-label="Puana göre filtrele"
              className="px-3 py-2 border border-border rounded-lg text-sm bg-white outline-none focus:border-primary"
            >
              <option value="">Tüm puanlar</option>
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} yıldız</option>)}
            </select>
            {bookFilter && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-primary/10 text-primary rounded-full pl-3 pr-1.5 py-1.5">
                Kitap: {bookFilter.title}
                <button onClick={() => { setBookFilter(null); setPage(1) }} aria-label="Kitap filtresini kaldır" className="p-0.5 rounded-full hover:bg-primary/20"><X className="w-3 h-3" /></button>
              </span>
            )}
          </div>

          <ReportState loading={reviews.loading && !reviews.data} error={reviews.error} />

          {!reviews.error && reviews.data && (
            rows.length === 0 ? (
              <div className="bg-white rounded-xl border border-border py-14 text-center text-sm text-muted-foreground">
                {search || rating || bookFilter ? 'Filtreyle eşleşen yorum yok.' : 'Henüz hiçbir kitaba yorum yapılmadı.'}
              </div>
            ) : (
              <ul className="space-y-3">
                {rows.map((r) => (
                  <li key={r.id} className="bg-white rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => r.book && showBookReviews({ id: r.book.id, title: r.book.title } as ReviewedBook)}
                            className="text-sm font-bold text-foreground hover:text-primary transition-colors text-left"
                            title="Bu kitabın tüm yorumlarını göster"
                          >
                            {r.book?.title ?? 'Silinmiş kitap'}
                          </button>
                          {r.book?.is_deleted && <span className="text-[10px] font-bold bg-zinc-200 text-zinc-600 rounded px-1.5 py-0.5">Silinmiş kitap</span>}
                          {r.book?.author && <span className="text-xs text-muted-foreground">· {r.book.author}</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Stars value={r.rating} />
                          <span className="font-semibold text-foreground">{r.user?.name ?? 'Silinmiş kullanıcı'}</span>
                          {r.user?.email && <span>({r.user.email})</span>}
                          <span>· {dateTime(r.created_at)}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => remove(r.id, r.user?.name ?? 'Bu')}
                        disabled={busyId === r.id}
                        aria-label="Yorumu sil"
                        title="Uygunsuz yorumu sil"
                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {r.comment
                      ? <p className="mt-2 text-sm text-foreground/90 bg-muted/40 rounded-lg px-3 py-2">{r.comment}</p>
                      : <p className="mt-2 text-xs italic text-muted-foreground">Yalnızca puan verildi, yorum yazılmadı.</p>}
                  </li>
                ))}
              </ul>
            )
          )}
          <Pager page={page} last={reviews.data?.meta.last_page ?? 1} onChange={setPage} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={bookSearch}
              onChange={(e) => { setBookSearch(e.target.value); setBookPage(1) }}
              placeholder="Kitap veya yazar ara..."
              className="w-full pl-9 pr-4 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary"
            />
          </div>

          <ReportState loading={books.loading && !books.data} error={books.error} />

          {!books.error && books.data && (
            <div className="bg-white rounded-xl border border-border overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <th className="text-left px-4 py-3">Kitap</th>
                    <th className="text-left px-4 py-3">Ortalama Puan</th>
                    <th className="text-center px-4 py-3">Yorum</th>
                    <th className="text-left px-4 py-3 hidden md:table-cell">Son Yorum</th>
                    <th className="text-center px-4 py-3">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {bookRows.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      {bookSearch ? 'Aramanızla eşleşen kitap yok.' : 'Henüz hiçbir kitaba yorum yapılmadı.'}
                    </td></tr>
                  )}
                  {bookRows.map((b) => (
                    <tr key={b.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-foreground">
                          {b.title}
                          {b.is_deleted && <span className="ml-2 text-[10px] font-bold bg-zinc-200 text-zinc-600 rounded px-1.5 py-0.5">Silinmiş</span>}
                        </p>
                        {b.author && <p className="text-xs text-muted-foreground">{b.author}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2"><Stars value={b.average_rating} /><span className="text-sm font-semibold">{b.average_rating.toFixed(1)}</span></div>
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-semibold text-foreground">{b.reviews_count}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">{b.last_review_at ? dateTime(b.last_review_at) : '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={() => showBookReviews(b)} className="text-xs font-semibold text-primary border border-primary/30 hover:bg-primary/10 px-3 py-1.5 rounded-md transition-colors">
                          Yorumları Gör
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={bookPage} last={books.data?.meta.last_page ?? 1} onChange={setBookPage} />
        </div>
      )}
    </div>
  )
}
