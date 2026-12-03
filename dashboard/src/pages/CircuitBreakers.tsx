import { useState, useEffect, useCallback } from 'react'
import { api } from '../api/client'
import type { UpstreamInstance } from '../api/types'
import StatusBadge from '../components/StatusBadge'
import { Activity, RefreshCw, Loader2, AlertTriangle, RotateCcw } from 'lucide-react'
import { fetchGatewayHealth, fetchCircuitBreakerStates, resetCircuitBreakers } from '../api/metrics'
import type { GatewayHealth, GatewayBreakerState } from '../api/metrics'

export default function CircuitBreakers() {
  const [upstreams, setUpstreams] = useState<UpstreamInstance[]>([])
  const [health, setHealth] = useState<GatewayHealth[]>([])
  const [breakerStates, setBreakerStates] = useState<GatewayBreakerState[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [upstreamData, healthData, breakerData] = await Promise.allSettled([
        api.get<UpstreamInstance[]>('/upstreams'),
        fetchGatewayHealth(),
        fetchCircuitBreakerStates(),
      ])
      if (upstreamData.status === 'fulfilled') setUpstreams(upstreamData.value)
      else setError('Could not load upstream instances from Admin API')
      if (healthData.status === 'fulfilled') setHealth(healthData.value)
      if (breakerData.status === 'fulfilled') setBreakerStates(breakerData.value)
    } catch {
      setError('Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, 10000)
    return () => clearInterval(interval)
  }, [load])

  const healthyGateways = health.filter(h => h.healthy).length
  const services = [...new Set(upstreams.map(u => u.serviceId))]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Circuit Breakers</h1>
          <p className="text-sm text-argus-muted mt-1">Per-backend upstream health · auto-refreshes every 10s</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Gateway health */}
      <div className="grid grid-cols-3 gap-4">
        {health.length > 0 ? health.map(gw => (
          <div key={gw.instance} className={`bg-argus-card border rounded-lg p-4 text-center ${gw.healthy ? 'border-argus-border' : 'border-red-500/50'}`}>
            <div className="font-mono text-sm mb-1">{gw.instance}</div>
            <StatusBadge status={gw.healthy ? 'UP' : gw.status || 'DOWN'} size="md" />
          </div>
        )) : (
          <>
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
                <div className="font-mono text-sm mb-1 text-argus-muted">gateway-{i}</div>
                <span className="text-xs text-argus-muted">checking...</span>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 text-blue-300 text-xs flex items-start gap-2">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <div>
          <strong>Note:</strong> Circuit breakers are wired into the proxy filter (5 failures in 30s trips the breaker).
          States live in-memory on each gateway instance. The table below shows registered upstream instances.
          {healthyGateways > 0 && ` All ${healthyGateways} gateway instance(s) are healthy.`}
          {' '}To demo: <code className="bg-argus-bg px-1 rounded">POST http://localhost:8081/fault?mode=fail</code> then send requests.
        </div>
      </div>

      {/* Live circuit breaker states per gateway */}
      {breakerStates.some(gw => gw.breakers.length > 0) && (
        <div className="bg-argus-card border border-argus-border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-argus-border flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Activity size={14} className="text-argus-accent" />
              Live Circuit Breaker States
              <span className="text-xs text-argus-muted font-normal">(per gateway instance)</span>
            </h3>
            <button
              onClick={async () => { await resetCircuitBreakers(); load() }}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-argus-bg border border-argus-border hover:border-yellow-500/50 text-xs rounded text-yellow-400"
            >
              <RotateCcw size={12} /> Reset All Breakers
            </button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-argus-border">
                <th className="px-4 py-2 text-left text-xs font-medium text-argus-muted uppercase">Upstream</th>
                {breakerStates.map(gw => (
                  <th key={gw.instance} className="px-4 py-2 text-center text-xs font-medium text-argus-muted uppercase">{gw.instance}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-argus-border">
              {[...new Set(breakerStates.flatMap(gw => gw.breakers.map(b => b.upstreamId)))].sort().map(upstreamId => (
                <tr key={upstreamId} className="hover:bg-argus-bg/50">
                  <td className="px-4 py-2 font-mono text-sm">{upstreamId}</td>
                  {breakerStates.map(gw => {
                    const breaker = gw.breakers.find(b => b.upstreamId === upstreamId)
                    const state = breaker?.state || (gw.reachable ? '—' : '?')
                    const color = state === 'CLOSED' ? 'text-green-400 bg-green-500/10 border-green-500/30'
                      : state === 'OPEN' ? 'text-red-400 bg-red-500/10 border-red-500/30'
                      : state === 'HALF_OPEN' ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30'
                      : 'text-argus-muted'
                    return (
                      <td key={gw.instance} className="px-4 py-2 text-center">
                        {state !== '—' && state !== '?' ? (
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${color}`}>
                            {state}
                          </span>
                        ) : (
                          <span className="text-xs text-argus-muted">{state}</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-300 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex items-center justify-center gap-2">
          <Loader2 className="animate-spin" size={16} /> Loading upstream instances...
        </div>
      ) : upstreams.length === 0 ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex flex-col items-center gap-2">
          <Activity size={32} className="text-argus-border" />
          <p>No upstream instances registered</p>
        </div>
      ) : (
        <>
          {/* Summary by service */}
          <div className="grid grid-cols-4 gap-4">
            {services.map(svc => {
              const instances = upstreams.filter(u => u.serviceId === svc)
              return (
                <div key={svc} className="bg-argus-card border border-argus-border rounded-lg p-4">
                  <div className="text-sm font-medium">{svc}</div>
                  <div className="text-2xl font-bold text-argus-text mt-1">{instances.length}</div>
                  <div className="text-xs text-argus-muted">instance{instances.length !== 1 ? 's' : ''} registered</div>
                </div>
              )
            })}
          </div>

          {/* Full table */}
          <div className="bg-argus-card border border-argus-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-argus-border">
                  <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Instance</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Service</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Host:Port</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-argus-muted uppercase">Weight</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Canary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-argus-border">
                {upstreams.map(u => (
                  <tr key={u.id} className="hover:bg-argus-bg/50">
                    <td className="px-4 py-3 font-mono text-sm">{u.id}</td>
                    <td className="px-4 py-3 text-sm text-argus-text-secondary">{u.serviceId}</td>
                    <td className="px-4 py-3 text-sm font-mono text-argus-text-secondary">{u.host}:{u.port}</td>
                    <td className="px-4 py-3 text-sm text-right">{u.weight ?? 1}</td>
                    <td className="px-4 py-3">{u.canary ? <StatusBadge status="Canary" /> : <span className="text-xs text-argus-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="bg-argus-card border border-argus-border rounded-lg p-4">
        <h3 className="text-sm font-semibold mb-3">Circuit breaker state machine (FR-10)</h3>
        <div className="flex items-center justify-center gap-8 py-4 text-xs">
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-green-500 bg-green-500/10 flex items-center justify-center font-medium text-green-400">Closed</div>
            <div className="text-argus-muted mt-2">Normal operation</div>
          </div>
          <div className="text-argus-muted">→ failures exceed threshold →</div>
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-red-500 bg-red-500/10 flex items-center justify-center font-medium text-red-400">Open</div>
            <div className="text-argus-muted mt-2">Requests rejected</div>
          </div>
          <div className="text-argus-muted">→ timeout expires →</div>
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-yellow-500 bg-yellow-500/10 flex items-center justify-center font-medium text-yellow-400">Half-Open</div>
            <div className="text-argus-muted mt-2">Trial requests</div>
          </div>
        </div>
      </div>
    </div>
  )
}
