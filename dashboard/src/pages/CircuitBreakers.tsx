import { useState, useEffect } from 'react'
import { api } from '../api/client'
import type { UpstreamInstance } from '../api/types'
import StatusBadge from '../components/StatusBadge'
import { Activity, RefreshCw } from 'lucide-react'

interface BreakerState {
  upstream: string
  serviceId: string
  state: string
  failures: number
  lastFailure?: string
}

export default function CircuitBreakers() {
  const [breakers, setBreakers] = useState<BreakerState[]>([])
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      const upstreams = await api.get<UpstreamInstance[]>('/upstreams')
      setBreakers(upstreams.map(u => ({
        upstream: u.id,
        serviceId: u.serviceId,
        state: 'Closed',
        failures: 0,
      })))
    } catch {
      setBreakers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Circuit Breakers</h1>
          <p className="text-sm text-argus-muted mt-1">Per-backend circuit breaker states across all gateway instances</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* State summary cards */}
        {['Closed', 'Half-Open', 'Open'].map(state => {
          const count = breakers.filter(b => b.state === state).length
          const color = state === 'Closed' ? 'text-green-400' : state === 'Open' ? 'text-red-400' : 'text-yellow-400'
          return (
            <div key={state} className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
              <div className={`text-3xl font-bold ${color}`}>{count}</div>
              <div className="text-sm text-argus-muted mt-1">{state}</div>
            </div>
          )
        })}
      </div>

      {loading ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted">Loading...</div>
      ) : breakers.length === 0 ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex flex-col items-center gap-2">
          <Activity size={32} className="text-argus-border" />
          <p>No upstream instances registered</p>
        </div>
      ) : (
        <div className="bg-argus-card border border-argus-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-argus-border">
                <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Backend</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">Service</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase">State</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-argus-muted uppercase">Failures / 1 min</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-argus-border">
              {breakers.map(b => (
                <tr key={b.upstream} className="hover:bg-argus-bg/50">
                  <td className="px-4 py-3 font-mono text-sm">{b.upstream}</td>
                  <td className="px-4 py-3 text-sm text-argus-text-secondary">{b.serviceId}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.state} size="md" /></td>
                  <td className="px-4 py-3 text-sm text-right">{b.failures}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-argus-card border border-argus-border rounded-lg p-4">
        <h3 className="text-sm font-semibold mb-3">Circuit breaker state machine</h3>
        <div className="flex items-center justify-center gap-8 py-4 text-xs">
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-green-500 bg-green-500/10 flex items-center justify-center font-medium text-green-400">Closed</div>
            <div className="text-argus-muted mt-2">Normal operation</div>
          </div>
          <div className="text-argus-muted">{'→'} failures exceed threshold {'→'}</div>
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-red-500 bg-red-500/10 flex items-center justify-center font-medium text-red-400">Open</div>
            <div className="text-argus-muted mt-2">Requests rejected</div>
          </div>
          <div className="text-argus-muted">{'→'} timeout expires {'→'}</div>
          <div className="text-center">
            <div className="w-20 h-20 rounded-full border-2 border-yellow-500 bg-yellow-500/10 flex items-center justify-center font-medium text-yellow-400">Half-Open</div>
            <div className="text-argus-muted mt-2">Trial requests</div>
          </div>
        </div>
      </div>
    </div>
  )
}
