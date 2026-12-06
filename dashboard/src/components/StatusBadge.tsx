interface StatusBadgeProps {
  status: string
  size?: 'sm' | 'md'
}

type Palette = { bg: string; fg: string; dot: string }

const palettes: Record<string, Palette> = {
  active:   { bg: 'rgba(52, 211, 153, 0.14)',  fg: '#6ee7b7', dot: '#34d399' },
  enabled:  { bg: 'rgba(52, 211, 153, 0.14)',  fg: '#6ee7b7', dot: '#34d399' },
  up:       { bg: 'rgba(52, 211, 153, 0.14)',  fg: '#6ee7b7', dot: '#34d399' },
  closed:   { bg: 'rgba(52, 211, 153, 0.14)',  fg: '#6ee7b7', dot: '#34d399' },
  healthy:  { bg: 'rgba(52, 211, 153, 0.14)',  fg: '#6ee7b7', dot: '#34d399' },
  disabled: { bg: 'rgba(248, 113, 113, 0.14)', fg: '#fca5a5', dot: '#f87171' },
  revoked:  { bg: 'rgba(248, 113, 113, 0.14)', fg: '#fca5a5', dot: '#f87171' },
  open:     { bg: 'rgba(248, 113, 113, 0.14)', fg: '#fca5a5', dot: '#f87171' },
  blocked:  { bg: 'rgba(248, 113, 113, 0.14)', fg: '#fca5a5', dot: '#f87171' },
  down:     { bg: 'rgba(248, 113, 113, 0.14)', fg: '#fca5a5', dot: '#f87171' },
  'half-open': { bg: 'rgba(251, 191, 36, 0.14)', fg: '#fcd34d', dot: '#fbbf24' },
  warning:  { bg: 'rgba(251, 191, 36, 0.14)',  fg: '#fcd34d', dot: '#fbbf24' },
  pending:  { bg: 'rgba(79, 140, 255, 0.14)',  fg: '#9bbcff', dot: '#4f8cff' },
  free:     { bg: 'rgba(34, 211, 238, 0.14)',  fg: '#67e8f9', dot: '#22d3ee' },
  pro:      { bg: 'rgba(167, 139, 250, 0.14)', fg: '#c4b5fd', dot: '#a78bfa' },
}

const fallback: Palette = { bg: 'rgba(100, 116, 139, 0.14)', fg: '#cbd5e1', dot: '#94a3b8' }

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const key = status.toLowerCase().replace(/_/g, '-')
  const p = palettes[key] || fallback
  const sizing = size === 'sm'
    ? 'px-2 py-0.5 text-[10px] gap-1.5'
    : 'px-2.5 py-1 text-xs gap-2'
  return (
    <span
      className={`inline-flex items-center rounded-full font-medium transition-colors duration-150 ${sizing}`}
      style={{ backgroundColor: p.bg, color: p.fg }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: p.dot }}
      />
      {status}
    </span>
  )
}
