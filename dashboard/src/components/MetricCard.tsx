import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'

export type MetricAccent = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'slate'

interface MetricCardProps {
  label: string
  value: string | number
  subtitle?: string
  trend?: { value: string; positive: boolean }
  accent?: MetricAccent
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
      className="argus-card argus-card--accented p-4 min-h-[112px] group"
      style={{ ['--accent' as any]: a.bar } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] uppercase tracking-wider text-argus-muted font-medium">
          {label}
        </div>
        {Icon && (
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110"
            style={{ background: a.chip, color: a.chipText }}
          >
            <Icon size={15} strokeWidth={2.5} />
          </div>
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-1.5">
        <div className="text-[28px] leading-none font-semibold text-argus-text num tracking-tight">
          {value}
        </div>
        {trend && (
          <span
            className="text-[11px] font-medium num"
            style={{ color: trend.positive ? '#34d399' : '#f87171' }}
          >
            {trend.positive ? '▲' : '▼'} {trend.value}
          </span>
        )}
      </div>

      {subtitle && (
        <div className="text-[11px] text-argus-text-secondary mt-2 leading-snug">
          {subtitle}
        </div>
      )}
    </div>
  )
}
