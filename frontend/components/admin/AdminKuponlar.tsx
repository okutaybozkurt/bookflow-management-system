'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Pencil, Plus, Power, Search, Ticket, Trash2 } from 'lucide-react'
import { useApp } from '@/lib/store'
import { ApiError, errorMessage } from '@/lib/api'
import { couponsApi, type Coupon, type CouponInput, type CouponStatus } from '@/lib/services'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const STATUS: Record<CouponStatus, { label: string; color: string }> = {
  active: { label: 'Aktif', color: 'text-green-700 bg-green-50' },
  inactive: { label: 'Pasif', color: 'text-zinc-600 bg-zinc-100' },
  scheduled: { label: 'Zamanlanmış', color: 'text-blue-700 bg-blue-50' },
  expired: { label: 'Süresi doldu', color: 'text-red-700 bg-red-50' },
  exhausted: { label: 'Limit doldu', color: 'text-amber-700 bg-amber-50' },
}

const EMPTY_FORM: CouponInput = {
  code: '', description: '', type: 'percent', value: '', min_order_amount: '', max_discount: '',
  usage_limit: '', per_user_limit: '1', starts_at: '', expires_at: '', is_active: true, first_order_only: false,
}

const money = (v: number) => `₺${v.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

/** ISO tarih → <input type="datetime-local"> değeri (yerel saat). */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const toForm = (c: Coupon): CouponInput => ({
  code: c.code, description: c.description ?? '', type: c.type, value: String(c.value),
  min_order_amount: c.min_order_amount ? String(c.min_order_amount) : '',
  max_discount: c.max_discount !== null ? String(c.max_discount) : '',
  usage_limit: c.usage_limit !== null ? String(c.usage_limit) : '',
  per_user_limit: String(c.per_user_limit),
  starts_at: toLocalInput(c.starts_at), expires_at: toLocalInput(c.expires_at), is_active: c.is_active,
  first_order_only: c.first_order_only,
})

const discountText = (c: Coupon) => (c.type === 'percent' ? `%${c.value}` : money(c.value))

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) : null

const inputClass = (invalid?: boolean) =>
  `w-full px-3 py-2 border rounded-lg text-sm outline-none transition-colors ${invalid ? 'border-red-400' : 'border-border focus:border-primary'}`

export default function AdminKuponlar() {
  const { addToast } = useApp()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const [editing, setEditing] = useState<Coupon | 'new' | null>(null)
  const [form, setForm] = useState<CouponInput>(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      setCoupons(await couponsApi.listAdmin())
    } catch (error) {
      addToast(errorMessage(error, 'Kuponlar yüklenemedi.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => { load() }, [load])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return coupons.filter((c) => !term || c.code.toLowerCase().includes(term) || (c.description ?? '').toLowerCase().includes(term))
  }, [coupons, search])

  const stats = useMemo(() => ({
    active: coupons.filter((c) => c.status === 'active').length,
    uses: coupons.reduce((sum, c) => sum + c.used_count, 0),
  }), [coupons])

  const set = <K extends keyof CouponInput>(key: K, value: CouponInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setFieldErrors((e) => ({ ...e, [key]: '' }))
  }

  const openCreate = () => { setForm(EMPTY_FORM); setFieldErrors({}); setEditing('new') }
  const openEdit = (c: Coupon) => { setForm(toForm(c)); setFieldErrors({}); setEditing(c) }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    try {
      const saved = editing === 'new' ? await couponsApi.create(form) : await couponsApi.update(editing.id, form)
      setCoupons((prev) => (editing === 'new' ? [saved, ...prev] : prev.map((c) => (c.id === saved.id ? saved : c))))
      addToast(editing === 'new' ? `${saved.code} kuponu oluşturuldu.` : `${saved.code} kuponu güncellendi.`, 'success')
      setEditing(null)
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setFieldErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])))
      } else {
        addToast(errorMessage(error, 'Kupon kaydedilemedi.'), 'error')
      }
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (c: Coupon) => {
    setBusyId(c.id)
    try {
      const updated = await couponsApi.update(c.id, { ...toForm(c), is_active: !c.is_active })
      setCoupons((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
      addToast(`${c.code} ${updated.is_active ? 'aktifleştirildi' : 'pasife alındı'}.`, 'success')
    } catch (error) {
      addToast(errorMessage(error, 'Durum değiştirilemedi.'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (c: Coupon) => {
    if (!confirm(`${c.code} kuponu silinsin mi?`)) return
    setBusyId(c.id)
    try {
      await couponsApi.remove(c.id)
      setCoupons((prev) => prev.filter((x) => x.id !== c.id))
      addToast(`${c.code} kuponu silindi.`, 'success')
    } catch (error) {
      addToast(errorMessage(error, 'Kupon silinemedi.'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const err = (key: string) => fieldErrors[key] && <p role="alert" className="text-xs text-red-600 mt-1">{fieldErrors[key]}</p>

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Kuponlar</h1>
          <p className="text-sm text-muted-foreground">
            {loading ? 'Yükleniyor...' : `${coupons.length} kupon · ${stats.active} aktif · ${stats.uses} kez kullanıldı`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kupon kodu ara..."
              className="pl-9 pr-4 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary w-56"
            />
          </div>
          <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold rounded-lg transition-colors">
            <Plus className="w-4 h-4" /> Yeni Kupon
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
              <th className="text-left px-4 py-3">Kupon</th>
              <th className="text-left px-4 py-3">İndirim</th>
              <th className="text-left px-4 py-3">Koşullar</th>
              <th className="text-center px-4 py-3">Kullanım</th>
              <th className="text-left px-4 py-3">Geçerlilik</th>
              <th className="text-center px-4 py-3">Durum</th>
              <th className="text-center px-4 py-3">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {!loading && visible.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                {coupons.length === 0 ? 'Henüz kupon oluşturulmadı.' : 'Aramanızla eşleşen kupon yok.'}
              </td></tr>
            )}
            {visible.map((c) => {
              const st = STATUS[c.status]
              const start = formatDate(c.starts_at)
              const end = formatDate(c.expires_at)
              return (
                <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors align-top">
                  <td className="px-4 py-3">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-foreground tracking-wide">
                      <Ticket className="w-3.5 h-3.5 text-primary" />{c.code}
                    </p>
                    {c.description && <p className="text-xs text-muted-foreground mt-0.5 max-w-[220px]">{c.description}</p>}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-foreground">
                    {discountText(c)}
                    {c.max_discount !== null && <span className="block text-[11px] font-normal text-muted-foreground">en fazla {money(c.max_discount)}</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground space-y-0.5">
                    <p>Min. sepet: <span className="text-foreground font-medium">{c.min_order_amount > 0 ? money(c.min_order_amount) : 'yok'}</span></p>
                    <p>Kişi başı: <span className="text-foreground font-medium">{c.per_user_limit} kez</span></p>
                    {c.first_order_only && <p className="text-primary font-semibold">Yalnızca ilk sipariş</p>}
                  </td>
                  <td className="px-4 py-3 text-center text-sm font-semibold text-foreground">
                    {c.used_count}<span className="text-muted-foreground font-normal"> / {c.usage_limit ?? '∞'}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {!start && !end ? 'Süresiz' : (
                      <>
                        {start && <p>Başlangıç: <span className="text-foreground">{start}</span></p>}
                        {end && <p>Bitiş: <span className="text-foreground">{end}</span></p>}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${st.color}`}>{st.label}</span>
                  </td>
                  <td className="px-4 py-3">
                    {busyId === c.id ? (
                      <Loader2 className="w-4 h-4 animate-spin mx-auto text-muted-foreground" />
                    ) : (
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(c)} aria-label={`${c.code} düzenle`} title="Düzenle" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => toggleActive(c)} aria-label={c.is_active ? `${c.code} pasife al` : `${c.code} aktifleştir`} title={c.is_active ? 'Pasife al' : 'Aktifleştir'}
                          className={`p-1.5 rounded-md transition-colors ${c.is_active ? 'text-green-600 hover:bg-green-50' : 'text-muted-foreground hover:bg-muted'}`}>
                          <Power className="w-4 h-4" />
                        </button>
                        <button onClick={() => remove(c)} aria-label={`${c.code} sil`} title="Sil" className="p-1.5 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open && !saving) setEditing(null) }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <form onSubmit={save} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing === 'new' ? 'Yeni kupon oluştur' : 'Kuponu düzenle'}</DialogTitle>
              <DialogDescription>Müşteriler sepette bu kodu girerek indirimden yararlanır. Tutarlar sunucuda hesaplanır.</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="c-code" className="text-xs font-semibold">Kupon kodu *</label>
                <input id="c-code" value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} maxLength={30}
                  placeholder="ORN. HOSGELDIN10" className={`${inputClass(!!fieldErrors.code)} uppercase tracking-wide`} />
                {err('code')}
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="c-type" className="text-xs font-semibold">İndirim türü *</label>
                <select id="c-type" value={form.type} onChange={(e) => set('type', e.target.value as CouponInput['type'])} className={`${inputClass(!!fieldErrors.type)} bg-white`}>
                  <option value="percent">Yüzde (%)</option>
                  <option value="fixed">Sabit tutar (TL)</option>
                </select>
                {err('type')}
              </div>

              <div className="col-span-2">
                <label htmlFor="c-desc" className="text-xs font-semibold">Açıklama</label>
                <input id="c-desc" value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={255}
                  placeholder="Müşterinin sepette göreceği kısa açıklama" className={inputClass(!!fieldErrors.description)} />
                {err('description')}
              </div>

              <div>
                <label htmlFor="c-value" className="text-xs font-semibold">{form.type === 'percent' ? 'İndirim oranı (%) *' : 'İndirim tutarı (TL) *'}</label>
                <input id="c-value" inputMode="decimal" value={form.value} onChange={(e) => set('value', e.target.value)} className={inputClass(!!fieldErrors.value)} />
                {err('value')}
              </div>
              <div>
                <label htmlFor="c-min" className="text-xs font-semibold">Minimum sepet tutarı (TL)</label>
                <input id="c-min" inputMode="decimal" value={form.min_order_amount} onChange={(e) => set('min_order_amount', e.target.value)} placeholder="Yok" className={inputClass(!!fieldErrors.min_order_amount)} />
                {err('min_order_amount')}
              </div>

              {form.type === 'percent' && (
                <div className="col-span-2">
                  <label htmlFor="c-max" className="text-xs font-semibold">Azami indirim (TL)</label>
                  <input id="c-max" inputMode="decimal" value={form.max_discount} onChange={(e) => set('max_discount', e.target.value)} placeholder="Sınırsız" className={inputClass(!!fieldErrors.max_discount)} />
                  {err('max_discount')}
                </div>
              )}

              <div>
                <label htmlFor="c-limit" className="text-xs font-semibold">Toplam kullanım limiti</label>
                <input id="c-limit" inputMode="numeric" value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} placeholder="Sınırsız" className={inputClass(!!fieldErrors.usage_limit)} />
                {err('usage_limit')}
              </div>
              <div>
                <label htmlFor="c-user" className="text-xs font-semibold">Kişi başı kullanım</label>
                <input id="c-user" inputMode="numeric" value={form.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value)} className={inputClass(!!fieldErrors.per_user_limit)} />
                {err('per_user_limit')}
              </div>

              <div>
                <label htmlFor="c-start" className="text-xs font-semibold">Başlangıç</label>
                <input id="c-start" type="datetime-local" value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} className={inputClass(!!fieldErrors.starts_at)} />
                {err('starts_at')}
              </div>
              <div>
                <label htmlFor="c-end" className="text-xs font-semibold">Bitiş</label>
                <input id="c-end" type="datetime-local" value={form.expires_at} onChange={(e) => set('expires_at', e.target.value)} className={inputClass(!!fieldErrors.expires_at)} />
                {err('expires_at')}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.first_order_only} onChange={(e) => set('first_order_only', e.target.checked)} className="w-4 h-4 accent-[oklch(0.68_0.19_46)]" />
              Yalnızca ilk siparişte geçerli (daha önce siparişi olan müşteri kullanamaz)
            </label>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="w-4 h-4 accent-[oklch(0.68_0.19_46)]" />
              Kupon aktif (müşteriler kullanabilir)
            </label>

            <DialogFooter>
              <button type="button" onClick={() => setEditing(null)} disabled={saving} className="px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-50">
                Vazgeç
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-60">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing === 'new' ? 'Oluştur' : 'Kaydet'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
