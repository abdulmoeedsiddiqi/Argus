import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'

export type MetricAccent = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'slate'

interface MetricCardProps {
  label: string
  value: string | number
  subtitle?: string
  trend?: { value: string; positive: boolean }
  /** One-colour hint for the top bar + icon tile. Defaults to blue. */
  accent?: MetricAccent
  /** Optional icon shown in a soft-coloured tile next to the value. */
  icon?: LucideIcon
}

const ACCENT: Record<MetricAccent, { bar: string; chip: string; chipText: string }> = {
  blue:   { bar: '#4f8cff', chip: 'rgba(79, 140, 255, 0.14)',  chipText: '#9bbcff' },
  green:  { bar: '#34d399', chip: 'rgba(52, 211, 153, 0.14)',  chipText: '#6ee7b7' },
  amber:  { bar: '#fbbf24', chip: 'rgba(251, 191, 36, 0.14)',  chipText: '#fcd34d' },
  red:    { bar: '#f87171', chip: 'rgba(248, 113, 113, 0.14)', chipText: '#fca5a5' },
  violet: { bar: '#a78bfa', chip: 'rgba(167, 139, 250, 0.14)', chipText: '#c4b5fd' },
  slate:  { bar: '#64748b', chip: 'rgba(100, 116, 139, 0.14)', chipText: '#cbd5e1' },
}

export default function MetricCard({
  label, value, subtitle, trend, accent = 'blue', icon: Icon,
}: MetricCardProps) {
  const a = ACCENT[accent]

  return (
    <div
      className="argus-card argus-card--accented p-4 animate-fade-in min-h-[112px]"
      style={{ ['--accent' as any]: a.bar } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] uppercase tracking-wider text-argus-muted font-medium">
          {label}
        </div>
        {Icon && (
          <div
            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
            style={{ background: a.chip, color: a.chipText }}
          >
            <Icon size={14} strokeWidth={2.5} />
          </div>
        )}
      </div>

      <div className="mt-1.5 flex items-baseline gap-1.5">
        <div className="text-[26px] leading-none font-semibold text-argus-text num">
          {value}
        </div>
        {trend && (
          <span
            className="text-[11px] num"
            style={{ color: trend.positive ? '#34d399' : '#f87171' }}
          >
            {trend.positive ? '▲' : '▼'} {trend.value}
          </span>
        )}
      </div>

      {subtitle && (
        <div className="text-[11px] text-argus-text-secondary mt-1.5 leading-snug">
          {subtitle}
        </div>
      )}
    </div>
  )
}
