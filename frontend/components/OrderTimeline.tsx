'use client'

import { CheckCircle, Clock, Package, Truck, XCircle, StickyNote } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Order, OrderEvent, OrderStatus } from '@/lib/store/types'

const EVENT_CONFIG: Record<OrderStatus, { label: string; icon: typeof Clock; dot: string }> = {
  pending: { label: 'Sipariş alındı', icon: Package, dot: 'bg-amber-500' },
  shipped: { label: 'Kargoya verildi', icon: Truck, dot: 'bg-blue-500' },
  delivered: { label: 'Teslim edildi', icon: CheckCircle, dot: 'bg-green-500' },
  cancelled: { label: 'Sipariş iptal edildi', icon: XCircle, dot: 'bg-red-500' },
}

const FLOW: OrderStatus[] = ['pending', 'shipped', 'delivered']

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function actorLabel(event: OrderEvent, audience: 'admin' | 'customer'): string | null {
  if (event.actorRole === null) return null
  if (audience === 'admin') {
    const role = event.actorRole === 'admin' ? 'Yönetici' : 'Müşteri'
    return event.actorName ? `${event.actorName} (${role})` : role
  }
  return event.actorRole === 'admin' ? 'Mağaza' : 'Siz'
}

interface Props {
  order: Order
  /** Yönetici panelinde işlemi yapanın adı görünür; müşteri yalnızca "Mağaza" / "Siz" görür. */
  audience: 'admin' | 'customer'
}

/** Sipariş ilerleme çubuğu + ayrıntılı durum geçmişi (kim, ne zaman, not). */
export default function OrderTimeline({ order, audience }: Props) {
  const reached = new Set(order.timeline.map((e) => e.status))
  const cancelled = order.status === 'cancelled'
  const events = order.timeline

  return (
    <div className="space-y-5">
      {/* İlerleme çubuğu */}
      <ol className="flex items-start" aria-label="Sipariş durumu">
        {FLOW.map((step, i) => {
          const done = reached.has(step) || (order.timeline.length === 0 && step === 'pending')
          const cfg = EVENT_CONFIG[step]
          const Icon = cfg.icon
          const last = i === FLOW.length - 1
          return (
            <li key={step} className={cn('flex items-center', !last && 'flex-1')}>
              <div className="flex flex-col items-center gap-1.5 w-20">
                <span
                  className={cn(
                    'w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors',
                    done && !cancelled ? 'bg-primary border-primary text-white'
                      : done && cancelled ? 'bg-muted border-muted-foreground/30 text-muted-foreground'
                      : 'bg-white border-border text-muted-foreground/50',
                  )}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className={cn('text-[10px] font-semibold text-center leading-tight', done ? 'text-foreground' : 'text-muted-foreground/60')}>
                  {cfg.label}
                </span>
              </div>
              {!last && (
                <span className={cn('h-0.5 flex-1 -mt-5 rounded', reached.has(FLOW[i + 1]) && !cancelled ? 'bg-primary' : 'bg-border')} />
              )}
            </li>
          )
        })}
      </ol>

      {cancelled && (
        <div className="flex items-center gap-2 text-xs font-semibold text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          <XCircle className="w-4 h-4" /> Bu sipariş iptal edildi; stok iade edildi.
        </div>
      )}

      {/* Ayrıntılı geçmiş */}
      {events.length === 0 ? (
        <p className="text-xs text-muted-foreground">Bu sipariş için ayrıntılı geçmiş kaydı bulunmuyor.</p>
      ) : (
        <ul className="relative space-y-4 pl-6 before:absolute before:left-[7px] before:top-1 before:bottom-1 before:w-px before:bg-border">
          {[...events].reverse().map((event) => {
            const cfg = EVENT_CONFIG[event.status]
            const by = actorLabel(event, audience)
            return (
              <li key={event.id} className="relative">
                <span className={cn('absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ring-1 ring-border', cfg.dot)} />
                <p className="text-sm font-semibold text-foreground">{cfg.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {dateTime(event.at)}{by ? ` · ${by}` : ''}
                </p>
                {event.note && (
                  <p className="mt-1 inline-flex items-start gap-1.5 text-xs text-foreground/80 bg-muted/50 rounded-md px-2.5 py-1.5">
                    <StickyNote className="w-3.5 h-3.5 mt-px shrink-0 text-muted-foreground" />
                    {event.note}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

