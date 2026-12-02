'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useApp } from '@/lib/store'
import { useFieldErrors } from '@/lib/useFieldErrors'
import { FieldError, FormErrorSummary } from '@/components/FormErrors'
import { cn } from '@/lib/utils'

const inputClass =
  'w-full px-3 py-2 border border-border rounded-lg text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/30'
const labelClass = 'block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type InfoField = 'name' | 'email' | 'phone' | 'address'
const INFO_FIELDS: InfoField[] = ['name', 'email', 'phone', 'address']
const INFO_LABELS: Record<InfoField, string> = { name: 'Ad Soyad', email: 'E-posta', phone: 'Telefon', address: 'Teslimat Adresi' }

type PwField = 'current' | 'next'
const PW_FIELDS: PwField[] = ['current', 'next']
const PW_ALIASES: Record<string, PwField> = { current_password: 'current', password: 'next' }
const PW_LABELS: Record<PwField, string> = { current: 'Mevcut Şifre', next: 'Yeni Şifre' }

/** Profil bilgilerini ve şifreyi backend üzerinden güncelleyen formlar. */
export default function ProfileForms() {
  const { userName, userEmail, userPhone, userAddress, updateProfile, addToast } = useApp()

  const [info, setInfo] = useState({ name: userName, email: userEmail, phone: userPhone, address: userAddress })
  const [infoBusy, setInfoBusy] = useState(false)
  const infoFe = useFieldErrors<InfoField>({ fields: INFO_FIELDS, labels: INFO_LABELS })

  const [pw, setPw] = useState({ current: '', next: '' })
  const [pwBusy, setPwBusy] = useState(false)
  const pwFe = useFieldErrors<PwField>({ fields: PW_FIELDS, aliases: PW_ALIASES, labels: PW_LABELS })

  const setInfoField = (key: InfoField, value: string) => {
    setInfo((prev) => ({ ...prev, [key]: value }))
    infoFe.clear(key)
  }
  const setPwField = (key: PwField, value: string) => {
    setPw((prev) => ({ ...prev, [key]: value }))
    pwFe.clear(key)
  }

  const saveInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    const valid = infoFe.validate({
      name: !info.name.trim() && 'Ad soyad zorunludur.',
      email: !info.email.trim() ? 'E-posta adresi zorunludur.' : !EMAIL_PATTERN.test(info.email.trim()) && 'Geçerli bir e-posta adresi girin.',
    })
    if (!valid) return

    setInfoBusy(true)
    try {
      await updateProfile(info)
      addToast('Bilgileriniz güncellendi.', 'success')
    } catch (error) {
      infoFe.setFromError(error, 'Bilgileriniz güncellenemedi.')
    } finally {
      setInfoBusy(false)
    }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const valid = pwFe.validate({
      current: !pw.current && 'Mevcut şifrenizi girin.',
      next: !pw.next ? 'Yeni şifre zorunludur.' : pw.next.length < 8 && 'Yeni şifre en az 8 karakter olmalıdır.',
    })
    if (!valid) return

    setPwBusy(true)
    try {
      await updateProfile({ current_password: pw.current, password: pw.next })
      setPw({ current: '', next: '' })
      addToast('Şifreniz değiştirildi.', 'success')
    } catch (error) {
      pwFe.setFromError(error, 'Şifre değiştirilemedi.')
    } finally {
      setPwBusy(false)
    }
  }

  // Hatalı alanın etiketi de kırmızıya döner.
  const infoLabel = (field: InfoField) => cn(labelClass, infoFe.has(field) && 'text-destructive')
  const pwLabel = (field: PwField) => cn(labelClass, pwFe.has(field) && 'text-destructive')

  return (
    <div className="space-y-6">
      <form ref={infoFe.formRef} noValidate onSubmit={saveInfo} className="bg-white border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-1 h-6 bg-primary rounded-full" />
          <h2 className="text-lg font-bold text-foreground">Hesap Bilgileri</h2>
        </div>

        <FormErrorSummary summary={infoFe.summary} />

        {INFO_FIELDS.map((field) => (
          <div key={field}>
            <label htmlFor={infoFe.inputId(field)} className={infoLabel(field)}>
              {field === 'email' ? 'E-posta Adresi' : INFO_LABELS[field]}{(field === 'name' || field === 'email') && ' *'}
            </label>
            {field === 'address' ? (
              <textarea
                rows={3}
                {...infoFe.fieldProps(field)}
                className={infoFe.fieldClass(field, `${inputClass} resize-none`)}
                value={info.address}
                onChange={(e) => setInfoField(field, e.target.value)}
              />
            ) : (
              <input
                type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                {...infoFe.fieldProps(field)}
                className={infoFe.fieldClass(field, inputClass)}
                value={info[field]}
                onChange={(e) => setInfoField(field, e.target.value)}
              />
            )}
            <FieldError id={infoFe.errorId(field)} message={infoFe.error(field)} />
          </div>
        ))}

        <button type="submit" disabled={infoBusy} className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-lg flex items-center justify-center gap-2">
          {infoBusy && <Loader2 className="w-4 h-4 animate-spin" />} Bilgilerimi Güncelle
        </button>
      </form>

      <form ref={pwFe.formRef} noValidate onSubmit={savePassword} className="bg-white border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-foreground">Şifre Değiştir</h2>

        <FormErrorSummary summary={pwFe.summary} />

        <div>
          <label htmlFor={pwFe.inputId('current')} className={pwLabel('current')}>Mevcut Şifre *</label>
          <input
            type="password"
            autoComplete="current-password"
            {...pwFe.fieldProps('current')}
            className={pwFe.fieldClass('current', inputClass)}
            value={pw.current}
            onChange={(e) => setPwField('current', e.target.value)}
          />
          <FieldError id={pwFe.errorId('current')} message={pwFe.error('current')} />
        </div>
        <div>
          <label htmlFor={pwFe.inputId('next')} className={pwLabel('next')}>Yeni Şifre *</label>
          <input
            type="password"
            autoComplete="new-password"
            placeholder="En az 8 karakter, harf ve rakam"
            {...pwFe.fieldProps('next')}
            className={pwFe.fieldClass('next', inputClass)}
            value={pw.next}
            onChange={(e) => setPwField('next', e.target.value)}
          />
          <FieldError id={pwFe.errorId('next')} message={pwFe.error('next')} />
        </div>

        <button type="submit" disabled={pwBusy} className="w-full border border-border hover:bg-muted disabled:opacity-50 text-sm font-semibold py-2.5 rounded-lg flex items-center justify-center gap-2">
          {pwBusy && <Loader2 className="w-4 h-4 animate-spin" />} Şifreyi Değiştir
        </button>
      </form>
    </div>
  )
}
