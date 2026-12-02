interface StatusBadgeProps {
  status: string
  size?: 'sm' | 'md'
}

const statusColors: Record<string, string> = {
  active: 'bg-green-500/20 text-green-400',
  enabled: 'bg-green-500/20 text-green-400',
  up: 'bg-green-500/20 text-green-400',
  closed: 'bg-green-500/20 text-green-400',
  healthy: 'bg-green-500/20 text-green-400',
  disabled: 'bg-red-500/20 text-red-400',
  revoked: 'bg-red-500/20 text-red-400',
  open: 'bg-red-500/20 text-red-400',
  blocked: 'bg-red-500/20 text-red-400',
  'half-open': 'bg-yellow-500/20 text-yellow-400',
  warning: 'bg-yellow-500/20 text-yellow-400',
  pending: 'bg-blue-500/20 text-blue-400',
  free: 'bg-cyan-500/20 text-cyan-400',
  pro: 'bg-purple-500/20 text-purple-400',
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const color = statusColors[status.toLowerCase()] || 'bg-gray-500/20 text-gray-400'
  const padding = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
  return (
    <span className={`inline-flex items-center rounded font-medium ${color} ${padding}`}>
      {status}
    </span>
  )
}
