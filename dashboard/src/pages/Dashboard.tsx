import { useState, useEffect, useCallback } from 'react'
import MetricCard from '../components/MetricCard'
import StatusBadge from '../components/StatusBadge'
import { api } from '../api/client'
import { fetchClusterMetrics, fetchGatewayHealth } from '../api/metrics'
import type { ClusterMetrics, GatewayHealth } from '../api/metrics'
import type { Route, Consumer, Plan, AuditEntry } from '../api/types'
import { RefreshCw, Loader2 } from 'lucide-react'

interface TrafficSnapshot {
  time: string
  allowed: number
  rateLimited: number
  errors: number
}

export default function Dashboard() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [consumers, setConsumers] = useState<Consumer[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])
  const [cluster, setCluster] = useState<ClusterMetrics | null>(null)
  const [health, setHealth] = useState<GatewayHealth[]>([])
  const [trafficHistory, setTrafficHistory] = useState<TrafficSnapshot[]>([])
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null)
  const [prevSnapshot, setPrevSnapshot] = useState<ClusterMetrics | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [clusterData, healthData, routesData, consumersData, plansData, auditData] = await Promise.allSettled([
        fetchClusterMetrics(),
        fetchGatewayHealth(),
        api.get<Route[]>('/routes'),
        api.get<Consumer[]>('/consumers'),
        api.get<Plan[]>('/plans'),
        api.get<AuditEntry[]>('/audit'),
      ])

      if (clusterData.status === 'fulfilled') {
        const newCluster = clusterData.value
        setPrevSnapshot(prev => {
          if (prev) {
            const now = new Date()
            const snap: TrafficSnapshot = {
              time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              allowed: Math.max(0, newCluster.successCount - prev.successCount),
              rateLimited: Math.max(0, newCluster.rateLimitedCount - prev.rateLimitedCount),
              errors: Math.max(0, newCluster.errorCount - prev.errorCount),
            }
            setTrafficHistory(h => [...h.slice(-29), snap])
          }
          return newCluster
        })
        setCluster(newCluster)
      }
      if (healthData.status === 'fulfilled') setHealth(healthData.value)
      if (routesData.status === 'fulfilled') setRoutes(routesData.value)
      if (consumersData.status === 'fulfilled') setConsumers(consumersData.value)
      if (plansData.status === 'fulfilled') setPlans(plansData.value)
      if (auditData.status === 'fulfilled') setAuditEntries(auditData.value)
      setLastRefresh(new Date())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const interval = setInterval(refresh, 5000)
    return () => clearInterval(interval)
  }, [refresh])

  const planMap = Object.fromEntries(plans.map(p => [p.id, p]))

  const successRate = cluster && cluster.totalRequests > 0
    ? ((cluster.successCount / cluster.totalRequests) * 100).toFixed(1)
    : '—'
  const rateLimitedPct = cluster && cluster.totalRequests > 0
    ? ((cluster.rateLimitedCount / cluster.totalRequests) * 100).toFixed(1)
    : '—'
  const errorPct = cluster && cluster.totalRequests > 0
    ? ((cluster.errorCount / cluster.totalRequests) * 100).toFixed(1)
    : '—'

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-argus-muted gap-2">
        <Loader2 className="animate-spin" size={20} />
        Loading cluster data from gateway instances...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Cluster overview</h1>
          <p className="text-sm text-argus-muted mt-1">
            Three gateway instances behind Nginx, sharing Redis counters and a Kafka event log.
            {lastRefresh && <span className="ml-2">Auto-refreshes every 5s · last: {lastRefresh.toLocaleTimeString()}</span>}
          </p>
        </div>
        <button onClick={refresh} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {!cluster ? (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 text-amber-300 text-sm">
          Could not reach any gateway instance. Metrics are unavailable.
        </div>
      ) : (
        <>
          {/* Metrics row */}
          <div className="grid grid-cols-6 gap-4">
            <MetricCard label="Total requests" value={cluster.totalRequests.toLocaleString()} subtitle="since gateway start · resets on restart" />
            <MetricCard label="Success rate (2xx)" value={successRate === '—' ? '—' : `${successRate}%`} subtitle={`${cluster.successCount.toLocaleString()} requests`} />
            <MetricCard label="Rate limited (429)" value={rateLimitedPct === '—' ? '—' : `${rateLimitedPct}%`} subtitle={`${cluster.rateLimitedCount.toLocaleString()} requests`} />
            <MetricCard label="Upstream errors (5xx)" value={errorPct === '—' ? '—' : `${errorPct}%`} subtitle={`${cluster.errorCount.toLocaleString()} requests`} />
            <MetricCard label="Latency avg / p95" value={cluster.avgLatencyMs > 0 ? `${cluster.avgLatencyMs.toFixed(0)} / ${cluster.p95LatencyMs.toFixed(0)} ms` : '—'} subtitle="across all gateways" />
            <MetricCard label="Auth failures (401)" value={cluster.authFailedCount.toLocaleString()} subtitle="invalid or missing keys" />
          </div>

          {cluster.healthyCount > 0 && cluster.healthyCount < 3 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2 text-amber-300 text-xs">
              Only {cluster.healthyCount}/3 gateway instances are reachable — the totals above exclude the unreachable instance(s).
            </div>
          )}

          {/* Traffic chart + Gateway instances */}
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 bg-argus-card border border-argus-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold">Traffic by outcome (live)</h3>
                  <p className="text-xs text-argus-muted">Delta per 5-second refresh interval across all gateway instances</p>
                </div>
                <div className="flex gap-4 text-xs text-argus-muted">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Allowed</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> 429</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> 5xx</span>
                </div>
              </div>
              {trafficHistory.length < 2 ? (
                <div className="h-[200px] flex items-center justify-center text-argus-muted text-sm">
                  Collecting traffic data... chart appears after two refresh intervals (10s).
                </div>
              ) : (
                <div className="h-[200px] flex items-end gap-1">
                  {trafficHistory.map((snap, i) => {
                    const total = snap.allowed + snap.rateLimited + snap.errors
                    const maxVal = Math.max(1, ...trafficHistory.map(s => s.allowed + s.rateLimited + s.errors))
                    const height = total > 0 ? (total / maxVal) * 180 : 2
                    const allowedH = total > 0 ? (snap.allowed / total) * height : 0
                    const rlH = total > 0 ? (snap.rateLimited / total) * height : 0
                    const errH = total > 0 ? (snap.errors / total) * height : 0
                    return (
                      <div key={i} className="flex-1 flex flex-col justify-end items-center group relative" title={`${snap.time}: ${snap.allowed} ok, ${snap.rateLimited} limited, ${snap.errors} errors`}>
                        {errH > 0 && <div className="w-full rounded-t-sm bg-red-500" style={{ height: errH }} />}
                        {rlH > 0 && <div className="w-full bg-amber-500" style={{ height: rlH }} />}
                        {allowedH > 0 && <div className="w-full rounded-b-sm bg-green-500/70" style={{ height: allowedH }} />}
                        {total === 0 && <div className="w-full bg-argus-border rounded-sm" style={{ height: 2 }} />}
                        {i % 5 === 0 && (
                          <span className="text-[9px] text-argus-muted mt-1 absolute -bottom-4">{snap.time.split(':').slice(1).join(':')}</span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="bg-argus-card border border-argus-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold">Gateway instances</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded ${cluster.healthyCount === 3 ? 'bg-green-500/20 text-green-400' : cluster.healthyCount > 0 ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'}`}>
                  {cluster.healthyCount}/3 healthy
                </span>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-argus-muted border-b border-argus-border">
                    <th className="text-left pb-2">Instance</th>
                    <th className="text-left pb-2">Status</th>
                    <th className="text-left pb-2">Requests</th>
                    <th className="text-right pb-2">Uptime</th>
                  </tr>
                </thead>
                <tbody>
                  {cluster.gateways.map(gw => {
                    const h = health.find(h => h.instance === gw.instance)
                    const totalReqs = gw.requests.reduce((sum, r) => sum + r.count, 0)
                    const upMin = Math.floor(gw.uptimeSeconds / 60)
                    return (
                      <tr key={gw.instance} className="border-b border-argus-border/50">
                        <td className="py-2 font-mono">{gw.instance}</td>
                        <td className="py-2"><StatusBadge status={gw.healthy ? (h?.status || 'UP') : 'DOWN'} /></td>
                        <td className="py-2 text-argus-text-secondary">{totalReqs.toLocaleString()}</td>
                        <td className="py-2 text-right text-argus-text-secondary">{upMin}m</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="flex gap-4 mt-4 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-argus-muted">Redis</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-argus-muted">Kafka</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-argus-muted">PostgreSQL</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Routes + Circuit breakers + Consumers */}
      <div className="grid grid-cols-3 gap-4">
        {/* Routes */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="text-sm font-semibold">Routes and load balancing</h3>
            <span className="bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded text-[10px]">{routes.length} routes</span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Route</th>
                <th className="text-left pb-2">Strategy</th>
                <th className="text-left pb-2">Backend</th>
              </tr>
            </thead>
            <tbody>
              {routes.map(r => (
                <tr key={r.id} className="border-b border-argus-border/50">
                  <td className="py-2 font-mono">{r.pathPrefix}/**</td>
                  <td className="py-2"><StatusBadge status={r.loadBalancingStrategy || 'round-robin'} /></td>
                  <td className="py-2 text-argus-text-secondary">{r.serviceId}</td>
                </tr>
              ))}
              {routes.length === 0 && (
                <tr><td colSpan={3} className="py-4 text-center text-argus-muted">No routes configured</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Rate limits */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Rate limits by plan</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Plan</th>
                <th className="text-left pb-2">Rate limit</th>
                <th className="text-right pb-2">Monthly quota</th>
              </tr>
            </thead>
            <tbody>
              {plans.map(p => (
                <tr key={p.id} className="border-b border-argus-border/50">
                  <td className="py-2 font-medium">{p.name}</td>
                  <td className="py-2 text-argus-text-secondary">{p.rateCapacity} / {Math.round(p.ratePeriodMs / 1000)}s</td>
                  <td className="py-2 text-right text-argus-text-secondary">{p.monthlyQuota > 0 ? p.monthlyQuota.toLocaleString() : '∞'}</td>
                </tr>
              ))}
              {plans.length === 0 && (
                <tr><td colSpan={3} className="py-4 text-center text-argus-muted">No plans configured</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Recent events */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Recent events</h3>
          <div className="space-y-3 text-xs max-h-48 overflow-y-auto">
            {auditEntries.slice(0, 8).map(entry => (
              <div key={entry.id} className="flex gap-3">
                <span className="text-argus-muted whitespace-nowrap">
                  {new Date(entry.occurredAt || entry.timestamp || '').toLocaleTimeString()}
                </span>
                <div>
                  <span className="font-medium">{entry.action}</span>
                  <span className="text-argus-text-secondary"> {entry.entityType}:{entry.entityId}</span>
                  {entry.detail && (
                    <div className="text-argus-muted mt-0.5">{entry.detail}</div>
                  )}
                </div>
              </div>
            ))}
            {auditEntries.length === 0 && (
              <p className="text-argus-muted py-4 text-center">No events yet — use the Admin API to create routes, consumers or plans.</p>
            )}
          </div>
        </div>
      </div>

      {/* Consumers */}
      <div className="bg-argus-card border border-argus-border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <h3 className="text-sm font-semibold">Consumers</h3>
          <span className="bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded text-[10px]">{consumers.length}</span>
        </div>
        {consumers.length === 0 ? (
          <p className="text-sm text-argus-muted text-center py-4">No consumers configured</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Name</th>
                <th className="text-left pb-2">Plan</th>
                <th className="text-left pb-2">Created</th>
              </tr>
            </thead>
            <tbody>
              {consumers.map(c => (
                <tr key={c.id} className="border-b border-argus-border/50">
                  <td className="py-2">{c.name || c.id}</td>
                  <td className="py-2"><StatusBadge status={planMap[c.planId]?.name || c.planId} /></td>
                  <td className="py-2 text-xs text-argus-muted">{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
