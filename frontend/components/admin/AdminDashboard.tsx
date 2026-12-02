'use client'

import { useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import { BookCopy, TrendingUp, Package, ShoppingCart, AlertTriangle, CheckCircle2, PackageX, Settings } from 'lucide-react'
import { useApp } from '@/lib/store'
import { reportsApi } from '@/lib/services'
import { useAsync } from '@/lib/useAsync'
import ReportState, { money, periodLabel } from './ReportState'

export default function AdminDashboard() {
  const { setAdminPage } = useApp()
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly')

  const summary = useAsync(() => reportsApi.summary(), [])
  const sales = useAsync(() => reportsApi.sales(period), [period])
  const top = useAsync(() => reportsApi.topBooks(6), [])
  const lowStock = useAsync(() => reportsApi.lowStock(), [])

  const s = summary.data
  const lowBooks = lowStock.data?.books ?? []
  const metricCards = s ? [
    { label: 'Toplam Kitap', value: s.total_books.toLocaleString('tr-TR'), icon: BookCopy, color: 'bg-primary/10 text-primary' },
    { label: 'Toplam Gelir', value: money(s.total_revenue), icon: TrendingUp, color: 'bg-green-100 text-green-600' },
    { label: 'Sipariş', value: `${s.total_orders.toLocaleString('tr-TR')} (${s.pending_orders} bekleyen)`, icon: ShoppingCart, color: 'bg-purple-100 text-purple-600' },
    { label: 'Toplam Stok', value: s.total_stock.toLocaleString('tr-TR'), icon: Package, color: 'bg-blue-100 text-blue-600' },
    {
      label: 'Stok Uyarısı',
      value: `${s.low_stock_count} kitap${s.out_of_stock_count ? ` (${s.out_of_stock_count} tükendi)` : ''}`,
      icon: AlertTriangle,
      color: s.low_stock_count > 0 ? 'bg-amber-100 text-amber-600' : 'bg-green-100 text-green-600',
    },
  ] : []

  const revenueData = (sales.data ?? []).map((p) => ({ name: periodLabel(p.period), gelir: p.revenue }))
  const topBooks = (top.data ?? []).map((b) => ({
    name: b.title.slice(0, 16) + (b.title.length > 16 ? '…' : ''), satis: b.quantity_sold,
  }))

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Gerçek sipariş verilerine dayalı özet bilgiler.</p>
      </div>

      <ReportState loading={summary.loading} error={summary.error} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="bg-white rounded-xl border border-border p-5 flex items-center gap-4">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground font-medium">{card.label}</p>
                <p className="text-lg font-bold text-foreground mt-0.5 truncate">{card.value}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-foreground text-sm">Gelir</h3>
              <p className="text-xs text-muted-foreground">İptal edilen siparişler hariç</p>
            </div>
            <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
              {(['monthly', 'yearly'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setPeriod(f)}
                  className={`text-xs px-3 py-1 rounded-md font-medium transition-all ${
                    period === f ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f === 'monthly' ? 'Aylık' : 'Yıllık'}
                </button>
              ))}
            </div>
          </div>
          <ReportState loading={sales.loading} error={sales.error} />
          {!sales.loading && !sales.error && (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0 0)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'oklch(0.5 0 0)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'oklch(0.5 0 0)' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(value: number) => [money(value), 'Gelir']} contentStyle={{ borderRadius: '8px', border: '1px solid oklch(0.9 0 0)', fontSize: '12px' }} />
                <Bar dataKey="gelir" name="Gelir" fill="oklch(0.68 0.19 46)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-white rounded-xl border border-border p-5">
          <div className="mb-4">
            <h3 className="font-semibold text-foreground text-sm">En Çok Satılan Kitaplar</h3>
            <p className="text-xs text-muted-foreground">Satış adedine göre sıralama</p>
          </div>
          <ReportState loading={top.loading} error={top.error} />
          {!top.loading && !top.error && (
            topBooks.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">Henüz satış yok.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topBooks} layout="vertical" barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0 0)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: 'oklch(0.5 0 0)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'oklch(0.5 0 0)' }} axisLine={false} tickLine={false} width={100} />
                  <Tooltip formatter={(value: number) => [value.toLocaleString('tr-TR') + ' adet', 'Satış']} contentStyle={{ borderRadius: '8px', border: '1px solid oklch(0.9 0 0)', fontSize: '12px' }} />
                  <Bar dataKey="satis" name="Satış" fill="oklch(0.68 0.19 46)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )
          )}
        </div>
      </div>

      <div className={`rounded-xl border p-5 ${lowBooks.length > 0 ? 'bg-amber-50 border-amber-200' : 'bg-white border-border'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className={`flex items-center gap-2 font-semibold text-sm ${lowBooks.length > 0 ? 'text-amber-800' : 'text-foreground'}`}>
            {lowBooks.length > 0 ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-green-600" />}
            Düşük stok uyarısı
            {lowStock.data && (
              <span className="text-xs font-normal text-muted-foreground">
                (stok {lowStock.data.threshold} ve altı)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAdminPage('ayarlar')}
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-md border border-border bg-white transition-colors"
            >
              <Settings className="w-3 h-3" /> Eşiği değiştir
            </button>
            {lowBooks.length > 0 && (
              <button
                onClick={() => setAdminPage('kitap-yonetimi')}
                className="text-xs font-bold text-white bg-primary hover:bg-primary/90 px-3 py-1 rounded-md transition-colors"
              >
                Stokları güncelle
              </button>
            )}
          </div>
        </div>

        <ReportState loading={lowStock.loading} error={lowStock.error} />
        {!lowStock.loading && !lowStock.error && lowBooks.length === 0 && (
          <p className="text-sm text-muted-foreground">Tüm kitapların stoğu yeterli. 👍</p>
        )}
        {lowBooks.length > 0 && (
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {lowBooks.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 bg-white border border-amber-200 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{b.title}</p>
                  {b.author && <p className="text-[10px] text-muted-foreground truncate">{b.author}</p>}
                </div>
                {b.stock === 0 ? (
                  <span className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-100 rounded-full px-2 py-0.5">
                    <PackageX className="w-3 h-3" /> Tükendi
                  </span>
                ) : (
                  <span className="shrink-0 text-[11px] font-bold text-amber-800 bg-amber-100 rounded-full px-2 py-0.5">
                    {b.stock} adet
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
