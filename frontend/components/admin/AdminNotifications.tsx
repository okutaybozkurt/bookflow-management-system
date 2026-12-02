'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Bell, PackageX, ShoppingBag } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { reportsApi, type LowStockReport, type ReportSummary } from '@/lib/services'
import { useApp } from '@/lib/store'

const REFRESH_MS = 60_000

/**
 * Yönetici üst çubuğundaki bildirim zili: bekleyen siparişler ve düşük/tükenen stok.
 * Veriler raporlardan (gerçek veri) gelir; sayfa değişince ve dakikada bir yenilenir.
 */
export default function AdminNotifications() {
  const { adminPage, setAdminPage } = useApp()
  const [summary, setSummary] = useState<ReportSummary | null>(null)
  const [low, setLow] = useState<LowStockReport | null>(null)
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([reportsApi.summary(), reportsApi.lowStock()])
      setSummary(s)
      setLow(l)
    } catch { /* bildirim alınamazsa zil sessizce boş kalır; sayfalar kendi hatasını gösterir */ }
  }, [])

  useEffect(() => { load() }, [load, adminPage])
  useEffect(() => {
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  const pending = summary?.pending_orders ?? 0
  const lowCount = summary?.low_stock_count ?? 0
  const total = pending + lowCount
  const preview = (low?.books ?? []).slice(0, 5)

  const go = (page: 'siparisler' | 'kitap-yonetimi') => { setOpen(false); setAdminPage(page) }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) load() }}>
      <PopoverTrigger asChild>
        <button
          aria-label={`Bildirimler${total ? ` (${total})` : ''}`}
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <Bell className="w-4.5 h-4.5" />
          {total > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center">
              {total > 99 ? '99+' : total}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-4 py-3 border-b border-border">
          <p className="text-sm font-bold text-foreground">Bildirimler</p>
        </div>

        {total === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Bekleyen bir uyarı yok. 👍</p>
        ) : (
          <div className="divide-y divide-border">
            {pending > 0 && (
              <button onClick={() => go('siparisler')} className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors">
                <span className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center shrink-0"><ShoppingBag className="w-4 h-4" /></span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">{pending} bekleyen sipariş</span>
                  <span className="block text-xs text-muted-foreground">Kargolamak veya iptal etmek için tıklayın</span>
                </span>
              </button>
            )}
            {lowCount > 0 && (
              <div className="px-4 py-3">
                <button onClick={() => go('kitap-yonetimi')} className="w-full flex items-start gap-3 text-left">
                  <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0"><AlertTriangle className="w-4 h-4" /></span>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      {lowCount} kitapta stok azaldı
                      {summary && summary.out_of_stock_count > 0 && `, ${summary.out_of_stock_count} tanesi tükendi`}
                    </span>
                    <span className="block text-xs text-muted-foreground">Stok {low?.threshold} ve altı</span>
                  </span>
                </button>
                <ul className="mt-2 ml-11 space-y-1">
                  {preview.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-foreground">{b.title}</span>
                      {b.stock === 0
                        ? <span className="shrink-0 flex items-center gap-0.5 font-bold text-red-600"><PackageX className="w-3 h-3" />Tükendi</span>
                        : <span className="shrink-0 font-bold text-amber-600">{b.stock}</span>}
                    </li>
                  ))}
                  {lowCount > preview.length && <li className="text-[11px] text-muted-foreground">+{lowCount - preview.length} kitap daha</li>}
                </ul>
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
