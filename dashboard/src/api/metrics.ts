const GATEWAY_PREFIXES = ['/gw1', '/gw2', '/gw3']
const GATEWAY_NAMES = ['gateway-1', 'gateway-2', 'gateway-3']

interface ParsedMetric {
  name: string
  labels: Record<string, string>
  value: number
}

function parsePrometheus(text: string): ParsedMetric[] {
  const metrics: ParsedMetric[] = []
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue
    const match = line.match(/^(\w+?)(\{(.+?)\})?\s+([\d.eE+\-]+|NaN|Inf|\+Inf|-Inf)$/)
    if (!match) continue
    const name = match[1]
    const labels: Record<string, string> = {}
    if (match[3]) {
      for (const pair of match[3].split(',')) {
        const [k, v] = pair.split('=')
        if (k && v) labels[k] = v.replace(/^"|"$/g, '')
      }
    }
    const value = parseFloat(match[4])
    if (!isNaN(value)) metrics.push({ name, labels, value })
  }
  return metrics
}

export interface GatewayMetrics {
  instance: string
  healthy: boolean
  requests: { status: string; count: number; totalTime: number }[]
  // Cumulative latency histogram buckets for proxied requests (uri="/**"), merged across statuses.
  // le is the upper bound in seconds (Infinity for the +Inf bucket); count is cumulative.
  latencyBuckets: { le: number; count: number }[]
  uptimeSeconds: number
}

/**
 * Linear-interpolated quantile from merged cumulative histogram buckets (same method Prometheus
 * histogram_quantile uses). Buckets must be sorted ascending by le and be cumulative.
 */
function quantileFromBuckets(buckets: { le: number; count: number }[], q: number): number {
  if (buckets.length === 0) return 0
  const total = buckets[buckets.length - 1].count
  if (total <= 0) return 0
  const target = q * total
  let lowerLe = 0
  let lowerCount = 0
  for (const b of buckets) {
    if (b.count >= target) {
      if (!isFinite(b.le)) return lowerLe // falls in the +Inf bucket: best estimate is the top finite bound
      const span = b.count - lowerCount
      const frac = span > 0 ? (target - lowerCount) / span : 0
      return lowerLe + (b.le - lowerLe) * frac
    }
    lowerLe = b.le
    lowerCount = b.count
  }
  return lowerLe
}

export interface ClusterMetrics {
  gateways: GatewayMetrics[]
  totalRequests: number
  successCount: number
  rateLimitedCount: number
  errorCount: number
  authFailedCount: number
  avgLatencyMs: number
  p95LatencyMs: number
  healthyCount: number
}

async function fetchGatewayMetrics(prefix: string, name: string): Promise<GatewayMetrics> {
  const res = await fetch(`${prefix}/actuator/prometheus`)
  if (!res.ok) return { instance: name, healthy: false, requests: [], latencyBuckets: [], uptimeSeconds: 0 }
  const text = await res.text()
  const metrics = parsePrometheus(text)

  const requests: { status: string; count: number; totalTime: number }[] = []
  for (const m of metrics) {
    if (m.name === 'http_server_requests_seconds_count' && m.labels.uri === '/**') {
      const status = m.labels.status || 'unknown'
      const sumMetric = metrics.find(
        s => s.name === 'http_server_requests_seconds_sum' && s.labels.uri === '/**' && s.labels.status === status
      )
      requests.push({ status, count: m.value, totalTime: sumMetric?.value || 0 })
    }
  }

  // Merge latency histogram buckets across statuses, keyed by le (upper bound in seconds).
  const bucketByLe = new Map<number, number>()
  for (const m of metrics) {
    if (m.name === 'http_server_requests_seconds_bucket' && m.labels.uri === '/**') {
      const raw = m.labels.le
      const le = raw === '+Inf' ? Infinity : parseFloat(raw)
      if (isNaN(le)) continue
      bucketByLe.set(le, (bucketByLe.get(le) || 0) + m.value)
    }
  }
  const latencyBuckets = [...bucketByLe.entries()]
    .map(([le, count]) => ({ le, count }))
    .sort((a, b) => a.le - b.le)

  const uptime = metrics.find(m => m.name === 'process_uptime_seconds')?.value || 0

  return { instance: name, healthy: true, requests, latencyBuckets, uptimeSeconds: uptime }
}

export async function fetchClusterMetrics(): Promise<ClusterMetrics> {
  const results = await Promise.allSettled(
    GATEWAY_PREFIXES.map((prefix, i) => fetchGatewayMetrics(prefix, GATEWAY_NAMES[i]))
  )

  const gateways = results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { instance: GATEWAY_NAMES[i], healthy: false, requests: [], latencyBuckets: [], uptimeSeconds: 0 }
  )

  let totalRequests = 0
  let successCount = 0
  let rateLimitedCount = 0
  let errorCount = 0
  let authFailedCount = 0
  let totalTime = 0

  for (const gw of gateways) {
    for (const r of gw.requests) {
      totalRequests += r.count
      totalTime += r.totalTime
      if (r.status.startsWith('2')) successCount += r.count
      else if (r.status === '429') rateLimitedCount += r.count
      else if (r.status.startsWith('5')) errorCount += r.count
      else if (r.status === '401' || r.status === '403') authFailedCount += r.count
    }
  }

  const avgLatencyMs = totalRequests > 0 ? (totalTime / totalRequests) * 1000 : 0

  // Real cluster-wide p95: merge every gateway's cumulative latency buckets by le, then interpolate.
  const mergedByLe = new Map<number, number>()
  for (const gw of gateways) {
    for (const b of gw.latencyBuckets) {
      mergedByLe.set(b.le, (mergedByLe.get(b.le) || 0) + b.count)
    }
  }
  const mergedBuckets = [...mergedByLe.entries()]
    .map(([le, count]) => ({ le, count }))
    .sort((a, b) => a.le - b.le)
  const p95LatencyMs = quantileFromBuckets(mergedBuckets, 0.95) * 1000

  return {
    gateways,
    totalRequests,
    successCount,
    rateLimitedCount,
    errorCount,
    authFailedCount,
    avgLatencyMs,
    p95LatencyMs,
    healthyCount: gateways.filter(g => g.healthy).length,
  }
}

export interface GatewayHealth {
  instance: string
  healthy: boolean
  status?: string
}

export interface BreakerStatus {
  upstreamId: string
  state: string
}

export interface GatewayBreakerState {
  instance: string
  breakers: BreakerStatus[]
  reachable: boolean
}

export async function fetchCircuitBreakerStates(): Promise<GatewayBreakerState[]> {
  const results = await Promise.allSettled(
    GATEWAY_PREFIXES.map(async (prefix, i) => {
      const res = await fetch(`${prefix}/internal/circuit-breakers`)
      if (!res.ok) return { instance: GATEWAY_NAMES[i], breakers: [], reachable: false }
      const data: BreakerStatus[] = await res.json()
      return { instance: GATEWAY_NAMES[i], breakers: data, reachable: true }
    })
  )
  return results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { instance: GATEWAY_NAMES[i], breakers: [], reachable: false }
  )
}

export async function resetCircuitBreakers(): Promise<void> {
  await Promise.allSettled(
    GATEWAY_PREFIXES.map(prefix => fetch(`${prefix}/internal/circuit-breakers/reset`, { method: 'POST' }))
  )
}

export async function fetchGatewayHealth(): Promise<GatewayHealth[]> {
  const results = await Promise.allSettled(
    GATEWAY_PREFIXES.map(async (prefix, i) => {
      const res = await fetch(`${prefix}/actuator/health`)
      const data = await res.json()
      return { instance: GATEWAY_NAMES[i], healthy: data.status === 'UP', status: data.status }
    })
  )
  return results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { instance: GATEWAY_NAMES[i], healthy: false, status: 'UNREACHABLE' }
  )
}
