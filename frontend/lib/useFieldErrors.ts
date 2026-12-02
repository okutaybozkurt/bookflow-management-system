'use client'

/**
 * Form alanı bazlı hata yönetimi.
 *
 * - API'nin 422 yanıtındaki `errors` haritasını (snake_case alan adları) form alanlarına eşler.
 * - Gönderim öncesi istemci tarafı zorunlu alan kontrollerini aynı biçimde gösterir.
 * - Kullanıcı bir alanı düzenlediğinde o alanın hatasını temizler.
 * - Hatalı alanları kırmızı çerçeveyle işaretlemek için sınıf ve erişilebilirlik (aria-*) özellikleri üretir.
 * - Başarısız gönderimde ilk hatalı alana kaydırır ve odaklar.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ApiError, errorMessage } from './api'
import { cn } from './utils'

/** Hatalı alana eklenen sınıflar (kırmızı çerçeve + hafif kırmızı zemin + halka). */
export const INVALID_FIELD_CLASS =
  'border-destructive bg-destructive/5 ring-2 ring-destructive/20 focus:border-destructive focus:ring-destructive/30'

/** Özet kutusundaki tek satır: metin ve (varsa) tıklanınca odaklanacak alanın kimliği. */
export interface ErrorSummaryItem {
  text: string
  targetId?: string
}

export interface ErrorSummaryData {
  title: string
  message?: string
  items: ErrorSummaryItem[]
}

/** İstemci kuralları: alan → hata mesajı (geçerliyse false/null/undefined). */
export type FieldRules<F extends string> = Partial<Record<F, string | false | null | undefined>>

interface Options<F extends string> {
  /** Formdaki alanların listesi (API alan adı aynıysa doğrudan eşlenir). */
  fields: readonly F[]
  /** API alan adı → form alanı (ör. author_id → author, shipping_address → address). */
  aliases?: Record<string, F>
  /** Özet listesinde mesajın önüne yazılacak alan etiketleri. */
  labels?: Partial<Record<F, string>>
  /** Alan işareti olmayan hatalarda (ör. 409, sepet satırı hataları) özet başlığı. */
  generalTitle?: string
  /** Alana eşlenemeyen hata olduğunda mesajın gösterileceği alan (tek alanlı formlar için). */
  fallbackField?: F
}

interface FromErrorOptions {
  /** Alana eşlenemeyen API anahtarları için özet satırı üretir (ör. items.0.quantity → kitap adı). */
  describe?: (key: string, message: string) => string
}

export function useFieldErrors<F extends string>({ fields, aliases = {}, labels = {}, generalTitle = 'İşlem tamamlanamadı', fallbackField }: Options<F>) {
  const uid = useId()
  const [errors, setErrors] = useState<Partial<Record<F, string>>>({})
  const [general, setGeneral] = useState<{ message?: string; extra: string[] } | null>(null)
  const [focusTick, setFocusTick] = useState(0)
  /** Formun (veya hata alanlarını kapsayan kutunun) referansı: ilk hatalı alanı bulmak için. */
  const formRef = useRef<HTMLFormElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const inputId = useCallback((field: F) => `${uid}-${field}`, [uid])
  const errorId = useCallback((field: F) => `${uid}-${field}-hata`, [uid])

  // Başarısız gönderimden sonra ilk hatalı alana kaydır ve odakla; alan yoksa özet kutusunu göster.
  useEffect(() => {
    if (focusTick === 0) return
    const root: ParentNode = formRef.current ?? containerRef.current ?? document
    const target = root.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?? root.querySelector<HTMLElement>('[data-error-summary]')
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (target.matches('input, select, textarea, button, [tabindex]')) target.focus({ preventScroll: true })
  }, [focusTick])

  const resolveField = useCallback((key: string): F | null => {
    const base = key.split('.')[0]
    if (aliases[key]) return aliases[key]
    if (aliases[base]) return aliases[base]
    if ((fields as readonly string[]).includes(key)) return key as F
    if ((fields as readonly string[]).includes(base)) return base as F
    return null
  }, [aliases, fields])

  /** Hata durumunu tamamen temizler (yeni gönderim, form kapatma vb.). */
  const reset = useCallback(() => {
    setErrors({})
    setGeneral(null)
  }, [])

  /** Kullanıcı alanı düzenlediğinde yalnızca o alanın hatasını kaldırır. */
  const clear = useCallback((field: F) => {
    setErrors((prev) => {
      if (!(field in prev)) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }, [])

  /**
   * Alan hatalarını doğrudan ayarlar. Boş metin ('') alanı yalnızca kırmızı işaretler, altına yazı koymaz.
   * İsteğe bağlı genel mesaj özet kutusunda gösterilir.
   */
  const setFieldErrors = useCallback((map: Partial<Record<F, string>>, message?: string) => {
    setErrors(map)
    setGeneral(message ? { message, extra: [] } : null)
    setFocusTick((t) => t + 1)
  }, [])

  /** İstemci kontrolleri: hata varsa alanları işaretler ve false döner. */
  const validate = useCallback((rules: FieldRules<F>) => {
    const found: Partial<Record<F, string>> = {}
    for (const [field, message] of Object.entries(rules) as [F, string | false | null | undefined][]) {
      if (message) found[field] = message
    }
    if (Object.keys(found).length === 0) {
      reset()
      return true
    }
    setFieldErrors(found)
    return false
  }, [reset, setFieldErrors])

  /** API (veya başka) bir hatayı alanlara dağıtır. Alan hatası bulunduysa true döner. */
  const setFromError = useCallback((error: unknown, fallback = 'İşlem başarısız.', opts: FromErrorOptions = {}) => {
    const found: Partial<Record<F, string>> = {}
    const extra: string[] = []

    if (error instanceof ApiError) {
      for (const [key, messages] of Object.entries(error.errors)) {
        const message = messages?.[0]
        if (!message) continue
        const field = resolveField(key)
        if (field) {
          if (!found[field]) found[field] = message
        } else {
          const text = opts.describe ? opts.describe(key, message) : message
          if (!extra.includes(text)) extra.push(text)
        }
      }
    }

    const hasFieldErrors = Object.keys(found).length > 0
    const message = errorMessage(error, fallback)

    // Alan eşlenemediyse ve tek alanlı bir formdaysak mesajı o alanın altında göster.
    if (!hasFieldErrors && extra.length === 0 && fallbackField) {
      found[fallbackField] = message
      setErrors(found)
      setGeneral(null)
    } else {
      setErrors(found)
      // 422 dışı hatalar (401/403/409, ağ hatası) yalnızca genel mesaj olarak özetlenir.
      setGeneral({ message: hasFieldErrors || extra.length > 0 ? undefined : message, extra })
    }
    setFocusTick((t) => t + 1)
    return hasFieldErrors
  }, [resolveField, fallbackField])

  const has = useCallback((field: F) => errors[field] !== undefined, [errors])
  const error = useCallback((field: F) => errors[field] || undefined, [errors])

  /** Girdiye verilecek kimlik ve erişilebilirlik özellikleri. */
  const fieldProps = useCallback((field: F) => ({
    id: inputId(field),
    'aria-invalid': errors[field] !== undefined ? (true as const) : undefined,
    'aria-describedby': errors[field] ? errorId(field) : undefined,
  }), [errors, inputId, errorId])

  /** Temel sınıflara, alan hatalıysa kırmızı vurguyu ekler (çakışan sınıfları tailwind-merge çözer). */
  const fieldClass = useCallback((field: F, base: string) => cn(base, errors[field] !== undefined && INVALID_FIELD_CLASS), [errors])

  /** Form üstündeki özet kutusu için veri (hata yoksa null). */
  const summary = useMemo<ErrorSummaryData | null>(() => {
    const items: ErrorSummaryItem[] = []
    for (const [field, message] of Object.entries(errors) as [F, string][]) {
      if (!message) continue
      const label = labels[field]
      items.push({ text: label ? `${label}: ${message}` : message, targetId: inputId(field) })
    }
    general?.extra.forEach((text) => items.push({ text }))
    const flagged = Object.keys(errors).length > 0
    if (!flagged && items.length === 0 && !general?.message) return null
    return {
      title: flagged ? 'Lütfen işaretli alanları düzeltin' : generalTitle,
      message: general?.message,
      items,
    }
  }, [errors, general, labels, inputId, generalTitle])

  return {
    errors, has, error, clear, reset, validate, setFieldErrors, setFromError,
    fieldProps, fieldClass, inputId, errorId, summary, formRef, containerRef,
  }
}

export type FieldErrorsApi<F extends string> = ReturnType<typeof useFieldErrors<F>>
