'use client'

import { AlertCircle, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ErrorSummaryData } from '@/lib/useFieldErrors'

/** Alanın hemen altında gösterilen kırmızı hata metni (ikonlu). */
export function FieldError({ id, message, className }: { id?: string; message?: string; className?: string }) {
  if (!message) return null
  return (
    <p
      id={id}
      className={cn(
        'mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-destructive animate-in fade-in slide-in-from-top-1 duration-200',
        className,
      )}
    >
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  )
}

/**
 * Formun en üstünde gösterilen hata özeti: başlık, (varsa) genel mesaj ve hatalı alanların listesi.
 * Listedeki bir satıra tıklanınca ilgili alana gidilir.
 */
export function FormErrorSummary({ summary, className }: { summary: ErrorSummaryData | null; className?: string }) {
  if (!summary) return null

  const focusTarget = (id?: string) => {
    if (!id) return
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-error-summary
      tabIndex={-1}
      className={cn(
        'rounded-xl border-2 border-destructive/60 bg-destructive/5 p-4 text-sm text-destructive shadow-sm outline-none',
        'animate-in fade-in slide-in-from-top-2 duration-300',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="pt-1.5 font-bold leading-snug">{summary.title}</p>
          {summary.message && <p className="font-medium text-destructive/90">{summary.message}</p>}
          {summary.items.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
              {summary.items.map((item, i) => (
                <li key={`${item.targetId ?? 'genel'}-${i}`}>
                  {item.targetId ? (
                    // Bağlantı (button değil): uzun metin satır içinde düzgün kırılır, klavyeyle de erişilir.
                    <a
                      href={`#${item.targetId}`}
                      onClick={(e) => { e.preventDefault(); focusTarget(item.targetId) }}
                      className="underline decoration-destructive/40 underline-offset-2 hover:decoration-destructive"
                    >
                      {item.text}
                    </a>
                  ) : (
                    item.text
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
