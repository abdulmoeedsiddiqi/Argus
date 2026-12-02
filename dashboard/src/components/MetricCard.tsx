interface MetricCardProps {
  label: string
  value: string | number
  subtitle?: string
  trend?: { value: string; positive: boolean }
}

export default function MetricCard({ label, value, subtitle, trend }: MetricCardProps) {
  return (
    <div className="bg-argus-card border border-argus-border rounded-lg p-4">
      <div className="text-xs text-argus-muted mb-1">{label}</div>
      <div className="text-2xl font-bold text-argus-text">{value}</div>
      {subtitle && (
        <div className="text-xs text-argus-text-secondary mt-0.5">{subtitle}</div>
      )}
      {trend && (
        <div className={`text-xs mt-1 ${trend.positive ? 'text-argus-success' : 'text-argus-danger'}`}>
          {trend.positive ? '▲' : '▼'} {trend.value}
        </div>
      )}
    </div>
  )
}
