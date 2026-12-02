import { useState } from 'react'
import { Plus, Trash2, Edit2, Server } from 'lucide-react'
import { useApi } from '../hooks/useApi'
import { api } from '../api/client'
import type { Route, UpstreamInstance } from '../api/types'
import DataTable from '../components/DataTable'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'

function RouteForm({ initial, onSave, onCancel }: {
  initial?: Route
  onSave: (route: Partial<Route>) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState({
    id: initial?.id || '',
    pathPrefix: initial?.pathPrefix || '',
    serviceId: initial?.serviceId || '',
    timeoutMs: initial?.timeoutMs || 5000,
    loadBalancingStrategy: initial?.loadBalancingStrategy || 'round-robin',
    rateLimitPerMinute: initial?.rateLimitPerMinute || 0,
  })

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-argus-muted mb-1">Route ID</label>
        <input
          value={form.id}
          onChange={e => setForm({ ...form, id: e.target.value })}
          disabled={!!initial}
          className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent disabled:opacity-50"
        />
      </div>
      <div>
        <label className="block text-xs text-argus-muted mb-1">Path prefix</label>
        <input
          value={form.pathPrefix}
          onChange={e => setForm({ ...form, pathPrefix: e.target.value })}
          placeholder="/orders"
          className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-argus-muted mb-1">Service ID</label>
          <input
            value={form.serviceId}
            onChange={e => setForm({ ...form, serviceId: e.target.value })}
            className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
          />
        </div>
        <div>
          <label className="block text-xs text-argus-muted mb-1">Timeout (ms)</label>
          <input
            type="number"
            value={form.timeoutMs}
            onChange={e => setForm({ ...form, timeoutMs: Number(e.target.value) })}
            className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-argus-muted mb-1">Load balancing</label>
          <select
            value={form.loadBalancingStrategy}
            onChange={e => setForm({ ...form, loadBalancingStrategy: e.target.value })}
            className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
          >
            <option value="round-robin">Round Robin</option>
            <option value="weighted">Weighted</option>
            <option value="least-connections">Least Connections</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-argus-muted mb-1">Rate limit / min</label>
          <input
            type="number"
            value={form.rateLimitPerMinute}
            onChange={e => setForm({ ...form, rateLimitPerMinute: Number(e.target.value) })}
            className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-3 py-1.5 text-sm text-argus-muted hover:text-argus-text">Cancel</button>
        <button onClick={() => onSave(form)} className="px-4 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">
          {initial ? 'Update' : 'Create'}
        </button>
      </div>
    </div>
  )
}

export default function Routes() {
  const { data: routes, loading, refetch } = useApi<Route[]>('/routes')
  const { data: upstreams, refetch: refetchUpstreams } = useApi<UpstreamInstance[]>('/upstreams')
  const [showRouteModal, setShowRouteModal] = useState(false)
  const [editRoute, setEditRoute] = useState<Route | undefined>()
  const [showUpstreamModal, setShowUpstreamModal] = useState(false)
  const [upstreamForm, setUpstreamForm] = useState({ id: '', serviceId: '', host: 'localhost', port: 8081, weight: 1 })

  async function saveRoute(route: Partial<Route>) {
    if (editRoute) {
      await api.put(`/routes/${route.id}`, route)
    } else {
      await api.post('/routes', route)
    }
    setShowRouteModal(false)
    setEditRoute(undefined)
    refetch()
  }

  async function deleteRoute(id: string) {
    await api.delete(`/routes/${id}`)
    refetch()
  }

  async function saveUpstream() {
    await api.post('/upstreams', upstreamForm)
    setShowUpstreamModal(false)
    setUpstreamForm({ id: '', serviceId: '', host: 'localhost', port: 8081, weight: 1 })
    refetchUpstreams()
  }

  async function deleteUpstream(id: string) {
    await api.delete(`/upstreams/${id}`)
    refetchUpstreams()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Routes & Upstreams</h1>
          <p className="text-sm text-argus-muted mt-1">Manage routing rules and backend service instances</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowUpstreamModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded transition-colors"
          >
            <Server size={14} /> Add upstream
          </button>
          <button
            onClick={() => { setEditRoute(undefined); setShowRouteModal(true) }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded transition-colors"
          >
            <Plus size={14} /> New route
          </button>
        </div>
      </div>

      <DataTable
        loading={loading}
        data={routes || []}
        columns={[
          { key: 'id', header: 'ID', render: r => <span className="font-mono font-medium">{r.id}</span> },
          { key: 'path', header: 'Path prefix', render: r => <span className="font-mono text-argus-accent">{r.pathPrefix}</span> },
          { key: 'service', header: 'Service', render: r => r.serviceId },
          { key: 'strategy', header: 'Strategy', render: r => <StatusBadge status={r.loadBalancingStrategy || 'round-robin'} /> },
          { key: 'timeout', header: 'Timeout', render: r => `${r.timeoutMs} ms` },
          { key: 'rateLimit', header: 'Rate limit', render: r => r.rateLimitPerMinute ? `${r.rateLimitPerMinute}/min` : '—' },
          {
            key: 'actions', header: '', render: r => (
              <div className="flex gap-1">
                <button onClick={() => { setEditRoute(r); setShowRouteModal(true) }} className="p-1 text-argus-muted hover:text-argus-accent"><Edit2 size={14} /></button>
                <button onClick={() => deleteRoute(r.id)} className="p-1 text-argus-muted hover:text-argus-danger"><Trash2 size={14} /></button>
              </div>
            ), className: 'w-20'
          },
        ]}
      />

      <h2 className="text-lg font-semibold mt-8">Upstream instances</h2>
      <DataTable
        data={upstreams || []}
        columns={[
          { key: 'id', header: 'ID', render: u => <span className="font-mono">{u.id}</span> },
          { key: 'service', header: 'Service', render: u => u.serviceId },
          { key: 'host', header: 'Host', render: u => <span className="font-mono">{u.host}:{u.port}</span> },
          { key: 'weight', header: 'Weight', render: u => u.weight ?? 1 },
          { key: 'canary', header: 'Canary', render: u => u.canary ? <StatusBadge status="canary" /> : '—' },
          {
            key: 'actions', header: '', render: u => (
              <button onClick={() => deleteUpstream(u.id)} className="p-1 text-argus-muted hover:text-argus-danger"><Trash2 size={14} /></button>
            ), className: 'w-10'
          },
        ]}
      />

      <Modal open={showRouteModal} onClose={() => { setShowRouteModal(false); setEditRoute(undefined) }} title={editRoute ? 'Edit route' : 'New route'}>
        <RouteForm initial={editRoute} onSave={saveRoute} onCancel={() => { setShowRouteModal(false); setEditRoute(undefined) }} />
      </Modal>

      <Modal open={showUpstreamModal} onClose={() => setShowUpstreamModal(false)} title="Add upstream instance">
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-argus-muted mb-1">Instance ID</label>
            <input value={upstreamForm.id} onChange={e => setUpstreamForm({ ...upstreamForm, id: e.target.value })}
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
          </div>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Service ID</label>
            <input value={upstreamForm.serviceId} onChange={e => setUpstreamForm({ ...upstreamForm, serviceId: e.target.value })}
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-argus-muted mb-1">Host</label>
              <input value={upstreamForm.host} onChange={e => setUpstreamForm({ ...upstreamForm, host: e.target.value })}
                className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
            </div>
            <div>
              <label className="block text-xs text-argus-muted mb-1">Port</label>
              <input type="number" value={upstreamForm.port} onChange={e => setUpstreamForm({ ...upstreamForm, port: Number(e.target.value) })}
                className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
            </div>
            <div>
              <label className="block text-xs text-argus-muted mb-1">Weight</label>
              <input type="number" value={upstreamForm.weight} onChange={e => setUpstreamForm({ ...upstreamForm, weight: Number(e.target.value) })}
                className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowUpstreamModal(false)} className="px-3 py-1.5 text-sm text-argus-muted hover:text-argus-text">Cancel</button>
            <button onClick={saveUpstream} className="px-4 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">Create</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
