'use client'

import { useEffect, useState } from 'react'
import { Loader2, PackageSearch } from 'lucide-react'
import { useApp } from '@/lib/store'
import { API_URL, errorMessage } from '@/lib/api'
import { settingsApi } from '@/lib/services'

export default function AdminSettings() {
  const { userName, userEmail, addToast } = useApp()
  const [threshold, setThreshold] = useState('')
  const [saved, setSaved] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    settingsApi.get()
      .then((s) => { setThreshold(String(s.low_stock_threshold)); setSaved(s.low_stock_threshold) })
      .catch((e) => addToast(errorMessage(e, 'Ayarlar yüklenemedi.'), 'error'))
      .finally(() => setLoading(false))
  }, [addToast])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d+$/.test(threshold.trim())) { setError('Lütfen 0 veya daha büyük bir tam sayı girin.'); return }
    setSaving(true)
    try {
      const s = await settingsApi.update({ low_stock_threshold: Number(threshold) })
      setSaved(s.low_stock_threshold)
      setError(null)
      addToast('Düşük stok eşiği güncellendi.', 'success')
    } catch (err) {
      setError(errorMessage(err, 'Ayar kaydedilemedi.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Ayarlar</h1>
        <p className="text-sm text-muted-foreground">Mağaza ayarları, hesap ve bağlantı bilgileri</p>
      </div>

      {/* Stok uyarı eşiği */}
      <form onSubmit={save} className="bg-white rounded-xl border border-border p-5 space-y-4 max-w-xl">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center"><PackageSearch className="w-4 h-4" /></span>
          <div>
            <h2 className="text-sm font-bold text-foreground">Düşük stok uyarı eşiği</h2>
            <p className="text-xs text-muted-foreground">Stoğu bu sayıya eşit veya altına düşen kitaplar dashboard ve bildirimlerde uyarı olarak görünür.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <input
              inputMode="numeric"
              value={threshold}
              disabled={loading}
              onChange={(e) => { setThreshold(e.target.value); setError(null) }}
              aria-label="Düşük stok eşiği"
              className={`w-full px-3 py-2 border rounded-lg text-sm outline-none transition-colors ${error ? 'border-red-400' : 'border-border focus:border-primary'}`}
            />
            {error && <p role="alert" className="text-xs text-red-600 mt-1">{error}</p>}
          </div>
          <button
            type="submit"
            disabled={saving || loading || Number(threshold) === saved}
            className="px-4 py-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Kaydet
          </button>
        </div>
      </form>

      {/* Hesap ve bağlantı bilgisi (salt okunur) */}
      <div className="bg-white rounded-xl border border-border divide-y divide-border max-w-3xl">
        {[
          { label: 'Oturum açan yönetici', value: `${userName} (${userEmail})` },
          { label: 'API adresi', value: API_URL },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between px-5 py-4">
            <p className="text-sm font-medium text-foreground">{item.label}</p>
            <p className="text-sm text-muted-foreground">{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
