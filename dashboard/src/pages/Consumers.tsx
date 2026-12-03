import { useState } from 'react'
import { Plus, Key, Trash2, RotateCcw, Ban } from 'lucide-react'
import { useApi } from '../hooks/useApi'
import { api } from '../api/client'
import type { Consumer, ApiKey, Plan, IssuedKey } from '../api/types'
import DataTable from '../components/DataTable'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'

export default function Consumers() {
  const { data: consumers, loading, refetch } = useApi<Consumer[]>('/consumers')
  const { data: plans } = useApi<Plan[]>('/plans')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ id: '', name: '', planId: '' })
  const [selectedConsumer, setSelectedConsumer] = useState<string | null>(null)
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [newKey, setNewKey] = useState<IssuedKey | null>(null)

  async function createConsumer() {
    await api.post('/consumers', form)
    setShowCreate(false)
    setForm({ id: '', name: '', planId: '' })
    refetch()
  }

  async function deleteConsumer(id: string) {
    await api.delete(`/consumers/${id}`)
    refetch()
  }

  async function viewKeys(consumerId: string) {
    setSelectedConsumer(consumerId)
    const data = await api.get<ApiKey[]>(`/consumers/${consumerId}/keys`)
    setKeys(data)
  }

  async function issueKey() {
    if (!selectedConsumer) return
    const result = await api.post<IssuedKey>(`/consumers/${selectedConsumer}/keys`)
    setNewKey(result)
    viewKeys(selectedConsumer)
  }

  async function revokeKey(keyId: string) {
    await api.post(`/keys/${keyId}/revoke`)
    if (selectedConsumer) viewKeys(selectedConsumer)
  }

  async function rotateKey(keyId: string) {
    const result = await api.post<IssuedKey>(`/keys/${keyId}/rotate`)
    setNewKey(result)
    if (selectedConsumer) viewKeys(selectedConsumer)
  }

  const planMap = Object.fromEntries((plans || []).map(p => [p.id, p]))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Consumers & API Keys</h1>
          <p className="text-sm text-argus-muted mt-1">Manage API consumers and their access keys</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded"
        >
          <Plus size={14} /> New consumer
        </button>
      </div>

      <DataTable
        loading={loading}
        data={consumers || []}
        columns={[
          { key: 'id', header: 'ID', render: c => <span className="font-mono font-medium">{c.id}</span> },
          { key: 'name', header: 'Name', render: c => c.name },
          { key: 'plan', header: 'Plan', render: c => {
            const plan = planMap[c.planId]
            return <StatusBadge status={plan?.name || c.planId} />
          }},
          { key: 'enabled', header: 'Status', render: c => <StatusBadge status={c.enabled ? 'Active' : 'Disabled'} /> },
          {
            key: 'actions', header: '', render: c => (
              <div className="flex gap-1">
                <button onClick={() => viewKeys(c.id)} className="flex items-center gap-1 px-2 py-1 text-xs bg-argus-bg border border-argus-border rounded hover:border-argus-accent">
                  <Key size={12} /> Keys
                </button>
                <button onClick={() => deleteConsumer(c.id)} className="p-1 text-argus-muted hover:text-argus-danger"><Trash2 size={14} /></button>
              </div>
            ), className: 'w-32'
          },
        ]}
      />

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="New consumer">
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-argus-muted mb-1">Consumer ID</label>
            <input value={form.id} onChange={e => setForm({ ...form, id: e.target.value })}
              placeholder="shop-app"
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
          </div>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Display name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="Shop App"
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
          </div>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Plan</label>
            <select value={form.planId} onChange={e => setForm({ ...form, planId: e.target.value })}
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent">
              <option value="">Select plan...</option>
              {(plans || []).map(p => <option key={p.id} value={p.id}>{p.name} ({p.rateCapacity} req / {Math.round(p.ratePeriodMs / 1000)}s)</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-sm text-argus-muted">Cancel</button>
            <button onClick={createConsumer} className="px-4 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">Create</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!selectedConsumer} onClose={() => { setSelectedConsumer(null); setNewKey(null) }} title={`API Keys — ${selectedConsumer}`}>
        <div className="space-y-4">
          {newKey && (
            <div className="bg-green-500/10 border border-green-500/30 rounded p-3">
              <p className="text-xs text-green-400 font-medium mb-1">New key issued (shown once):</p>
              <code className="text-sm text-green-300 break-all">{newKey.fullKey}</code>
            </div>
          )}

          <div className="space-y-2">
            {keys.map(k => (
              <div key={k.id} className="flex items-center justify-between bg-argus-bg rounded px-3 py-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm">{k.prefix}...</span>
                  <StatusBadge status={k.status} />
                </div>
                <div className="flex gap-1">
                  {k.status === 'ACTIVE' && (
                    <>
                      <button onClick={() => rotateKey(k.id)} className="p-1 text-argus-muted hover:text-argus-accent" title="Rotate"><RotateCcw size={14} /></button>
                      <button onClick={() => revokeKey(k.id)} className="p-1 text-argus-muted hover:text-argus-danger" title="Revoke"><Ban size={14} /></button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {keys.length === 0 && <p className="text-sm text-argus-muted text-center py-4">No keys issued</p>}
          </div>

          <button onClick={issueKey} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">
            <Key size={14} /> Issue new key
          </button>
        </div>
      </Modal>
    </div>
  )
}
