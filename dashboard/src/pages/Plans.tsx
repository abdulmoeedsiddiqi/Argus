import { useState } from 'react'
import { Plus, Trash2, Edit2 } from 'lucide-react'
import { useApi } from '../hooks/useApi'
import { api } from '../api/client'
import type { Plan } from '../api/types'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'

export default function Plans() {
  const { data: plans, loading, refetch } = useApi<Plan[]>('/plans')
  const [showModal, setShowModal] = useState(false)
  const [editPlan, setEditPlan] = useState<Plan | undefined>()
  const [form, setForm] = useState({ id: '', name: '', rateCapacity: 10, ratePeriodMs: 60000, monthlyQuota: 5000 })

  function openCreate() {
    setEditPlan(undefined)
    setForm({ id: '', name: '', rateCapacity: 10, ratePeriodMs: 60000, monthlyQuota: 5000 })
    setShowModal(true)
  }

  function openEdit(plan: Plan) {
    setEditPlan(plan)
    setForm({ id: plan.id, name: plan.name, rateCapacity: plan.rateCapacity, ratePeriodMs: plan.ratePeriodMs, monthlyQuota: plan.monthlyQuota })
    setShowModal(true)
  }

  async function save() {
    if (editPlan) {
      await api.put(`/plans/${form.id}`, form)
    } else {
      await api.post('/plans', form)
    }
    setShowModal(false)
    refetch()
  }

  async function deletePlan(id: string) {
    await api.delete(`/plans/${id}`)
    refetch()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Rate Limits & Quotas</h1>
          <p className="text-sm text-argus-muted mt-1">Manage plans that define rate limits and monthly quotas for consumers</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">
          <Plus size={14} /> New plan
        </button>
      </div>

      <DataTable
        loading={loading}
        data={plans || []}
        columns={[
          { key: 'id', header: 'ID', render: p => <span className="font-mono font-medium">{p.id}</span> },
          { key: 'name', header: 'Name', render: p => <span className="font-medium">{p.name}</span> },
          { key: 'rpm', header: 'Requests / minute', render: p => {
            const rpm = Math.round(p.rateCapacity / (p.ratePeriodMs / 60000))
            return (
              <div className="flex items-center gap-2">
                <div className="w-24 h-1.5 bg-argus-bg rounded-full overflow-hidden">
                  <div className="h-full bg-argus-accent rounded-full" style={{ width: `${Math.min(rpm / 1000 * 100, 100)}%` }} />
                </div>
                <span>{rpm}</span>
              </div>
            )
          }},
          { key: 'quota', header: 'Monthly quota', render: p => p.monthlyQuota.toLocaleString() },
          {
            key: 'actions', header: '', render: p => (
              <div className="flex gap-1">
                <button onClick={() => openEdit(p)} className="p-1 text-argus-muted hover:text-argus-accent"><Edit2 size={14} /></button>
                <button onClick={() => deletePlan(p.id)} className="p-1 text-argus-muted hover:text-argus-danger"><Trash2 size={14} /></button>
              </div>
            ), className: 'w-20'
          },
        ]}
      />

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editPlan ? 'Edit plan' : 'New plan'}>
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-argus-muted mb-1">Plan ID</label>
            <input value={form.id} onChange={e => setForm({ ...form, id: e.target.value })} disabled={!!editPlan}
              placeholder="free"
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent disabled:opacity-50" />
          </div>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="Free"
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-argus-muted mb-1">Rate capacity</label>
              <input type="number" value={form.rateCapacity} onChange={e => setForm({ ...form, rateCapacity: Number(e.target.value) })}
                className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
            </div>
            <div>
              <label className="block text-xs text-argus-muted mb-1">Monthly quota</label>
              <input type="number" value={form.monthlyQuota} onChange={e => setForm({ ...form, monthlyQuota: Number(e.target.value) })}
                className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowModal(false)} className="px-3 py-1.5 text-sm text-argus-muted">Cancel</button>
            <button onClick={save} className="px-4 py-1.5 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded">{editPlan ? 'Update' : 'Create'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
