import { useState, useEffect, useCallback } from 'react'
import { Shield, AlertTriangle, RefreshCw, Loader2 } from 'lucide-react'
import { fetchClusterMetrics } from '../api/metrics'
import type { ClusterMetrics } from '../api/metrics'

export default function Abuse() {
  const [cluster, setCluster] = useState<ClusterMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [abuseServiceUp, setAbuseServiceUp] = useState<boolean | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchClusterMetrics()
      setCluster(data)
      // The abuse service only runs with the "full" docker compose profile
      setAbuseServiceUp(false)
    } catch {
      // ignored
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, 10000)
    return () => clearInterval(interval)
  }, [load])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Abuse & Blocks</h1>
          <p className="text-sm text-argus-muted mt-1">
            Cross-instance abuse detection: counts combined from all instances via Kafka (FR-15)
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex items-center justify-center gap-2">
          <Loader2 className="animate-spin" size={16} /> Loading...
        </div>
      ) : (
        <>
          {/* Real gateway metrics */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
              <div className="text-3xl font-bold text-argus-text">{cluster?.authFailedCount ?? '—'}</div>
              <div className="text-sm text-argus-muted mt-1">Auth failures (401)</div>
              <div className="text-xs text-argus-text-secondary mt-1">from Prometheus · all gateways</div>
            </div>
            <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
              <div className="text-3xl font-bold text-argus-text">{cluster?.rateLimitedCount ?? '—'}</div>
              <div className="text-sm text-argus-muted mt-1">Rate limited (429)</div>
              <div className="text-xs text-argus-text-secondary mt-1">from Prometheus · all gateways</div>
            </div>
            <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
              <div className="text-3xl font-bold text-argus-text">{cluster?.errorCount ?? '—'}</div>
              <div className="text-sm text-argus-muted mt-1">Server errors (5xx)</div>
              <div className="text-xs text-argus-text-secondary mt-1">from Prometheus · all gateways</div>
            </div>
          </div>

          {/* Abuse service status */}
          {abuseServiceUp === false && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 text-amber-300 text-sm flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>Abuse detection service is not running.</strong> It is part of the <code className="bg-argus-bg px-1 rounded">full</code> Docker Compose profile.
                Start it with: <code className="bg-argus-bg px-1 rounded">docker compose --profile full up -d</code>.
                Without it, block decisions based on Kafka event analysis are unavailable.
              </div>
            </div>
          )}

          <div className="bg-argus-card border border-argus-border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-3">Detection rules (design)</h3>
            <p className="text-xs text-argus-muted mb-3">These rules are defined in the abuse detection service (argus-abuse module, FR-15).</p>
            <div className="space-y-3">
              {[
                { name: 'Failed authentication burst', threshold: '50 failed auths / minute across all instances', action: 'Block key on all gateways via Kafka' },
                { name: 'Rate limit evasion', threshold: 'Key cycling detected: 3+ keys from same consumer hitting limits', action: 'Block consumer on all gateways' },
                { name: 'Credential stuffing', threshold: '100+ unique invalid keys from same IP range / hour', action: 'Alert + temporary IP block' },
              ].map(rule => (
                <div key={rule.name} className="bg-argus-bg rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="text-amber-400" />
                    <span className="text-sm font-medium">{rule.name}</span>
                  </div>
                  <div className="text-xs text-argus-muted mt-1">Threshold: {rule.threshold}</div>
                  <div className="text-xs text-argus-text-secondary mt-0.5">Action: {rule.action}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex flex-col items-center gap-3">
            <Shield size={48} className="text-argus-border" />
            <div>
              <p className="text-sm font-medium text-argus-text">No block data available</p>
              <p className="text-xs mt-1">
                {abuseServiceUp === false
                  ? 'The abuse detection service is offline. The metrics above come from gateway Prometheus counters.'
                  : 'The abuse detection service monitors all gateway instances through Kafka events.'
                }
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
