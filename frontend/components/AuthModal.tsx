'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useApp } from '@/lib/store'
import { ApiError } from '@/lib/api'
import { useFieldErrors } from '@/lib/useFieldErrors'
import { FieldError, FormErrorSummary } from '@/components/FormErrors'
import { cn } from '@/lib/utils'

type Tab = 'login' | 'register'
type AuthField = 'name' | 'email' | 'password'

const AUTH_FIELDS: AuthField[] = ['name', 'email', 'password']
const AUTH_LABELS: Record<AuthField, string> = { name: 'Ad Soyad', email: 'E-posta', password: 'Şifre' }
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const inputBase =
  'w-full px-3 py-2.5 border border-border rounded-lg text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/30'
const labelBase = 'block text-xs font-semibold text-foreground mb-1.5'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [tab, setTab] = useState<Tab>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const { signIn, signUp, addToast } = useApp()
  const [submitting, setSubmitting] = useState(false)
  const fe = useFieldErrors<AuthField>({ fields: AUTH_FIELDS, labels: AUTH_LABELS })

  // Modal kapandığında eski hata işaretleri bir sonraki açılışta görünmesin.
  const { reset } = fe
  useEffect(() => { if (!isOpen) reset() }, [isOpen, reset])

  const switchTab = (next: Tab) => {
    setTab(next)
    fe.reset()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // İstemci kontrolleri: boş veya biçimi hatalı alanlar kırmızı işaretlenir.
    const valid = fe.validate({
      name: tab === 'register' && !name.trim() && 'Ad soyad zorunludur.',
      email: !email.trim() ? 'E-posta adresi zorunludur.' : !EMAIL_PATTERN.test(email.trim()) && 'Geçerli bir e-posta adresi girin.',
      password: !password
        ? 'Şifre zorunludur.'
        : tab === 'register' && password.length < 8 && 'Şifre en az 8 karakter olmalıdır.',
    })
    if (!valid) return

    setSubmitting(true)
    try {
      const user = tab === 'register'
        ? await signUp({ name, email, password })
        : await signIn(email, password)

      addToast(
        tab === 'register'
          ? 'Kayıt başarılı, hoş geldiniz!'
          : user.role === 'admin' ? 'Admin Paneline hoş geldiniz!' : 'Giriş başarılı!',
        'success'
      )
      setEmail('')
      setPassword('')
      setName('')
      onClose()
    } catch (err) {
      // Hatalı giriş (401): e-posta ve şifre alanları birlikte işaretlenir, mesaj özet kutusunda gösterilir.
      if (tab === 'login' && err instanceof ApiError && err.status === 401) {
        fe.setFieldErrors({ email: '', password: 'E-posta adresinizi ve şifrenizi kontrol edin.' }, err.message)
      } else {
        // 422 doğrulama hataları (ör. e-posta zaten kayıtlı, zayıf şifre) ilgili alanın altında gösterilir.
        fe.setFromError(err, tab === 'register' ? 'Kayıt başarısız.' : 'Giriş başarısız.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/60 backdrop-blur-md overflow-y-auto py-8 sm:items-center">
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-in fade-in zoom-in-95 duration-200 my-auto relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="text-xl font-bold text-foreground">
            {tab === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded-md transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => switchTab('login')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === 'login'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            Giriş Yap
          </button>
          <button
            onClick={() => switchTab('register')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === 'register'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            Kayıt Ol
          </button>
        </div>

        {/* Form */}
        <form ref={fe.formRef} noValidate onSubmit={handleSubmit} className="p-6 space-y-4">
          <FormErrorSummary summary={fe.summary} />

          {tab === 'register' && (
            <div>
              <label htmlFor={fe.inputId('name')} className={cn(labelBase, fe.has('name') && 'text-destructive')}>
                Ad Soyad
              </label>
              <input
                type="text"
                {...fe.fieldProps('name')}
                value={name}
                onChange={(e) => { setName(e.target.value); fe.clear('name') }}
                placeholder="Adınız ve soyadınız"
                className={fe.fieldClass('name', inputBase)}
              />
              <FieldError id={fe.errorId('name')} message={fe.error('name')} />
            </div>
          )}

          <div>
            <label htmlFor={fe.inputId('email')} className={cn(labelBase, fe.has('email') && 'text-destructive')}>
              Email Adresi
            </label>
            <input
              type="email"
              {...fe.fieldProps('email')}
              value={email}
              onChange={(e) => { setEmail(e.target.value); fe.clear('email') }}
              placeholder="ornek@kitapussu.com"
              className={fe.fieldClass('email', inputBase)}
            />
            <FieldError id={fe.errorId('email')} message={fe.error('email')} />
          </div>

          <div>
            <label htmlFor={fe.inputId('password')} className={cn(labelBase, fe.has('password') && 'text-destructive')}>
              Şifre
            </label>
            <input
              type="password"
              {...fe.fieldProps('password')}
              value={password}
              onChange={(e) => { setPassword(e.target.value); fe.clear('password') }}
              placeholder="••••••••"
              className={fe.fieldClass('password', inputBase)}
            />
            <FieldError id={fe.errorId('password')} message={fe.error('password')} />
          </div>

          {tab === 'register' && (
            <p className="text-xs text-muted-foreground">Şifre en az 8 karakter olmalı, harf ve rakam içermelidir.</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition-colors text-sm mt-6 shadow-lg shadow-primary/20"
          >
            {submitting ? 'Lütfen bekleyin...' : tab === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}
          </button>
        </form>
      </div>
    </div>
  )
}
