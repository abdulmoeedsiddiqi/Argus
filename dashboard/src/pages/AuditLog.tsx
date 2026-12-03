import { useState, useEffect, useCallback } from 'react'
import { api } from '../api/client'
import type { AuditEntry } from '../api/types'
import { FileText, RefreshCw, Loader2 } from 'lucide-react'

export default function AuditLog() {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.get<AuditEntry[]>('/audit')
      setEntries(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load audit log')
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
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-argus-muted mt-1">
            Configuration changes recorded by the Admin API · auto-refreshes every 10s
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-300 text-sm">{error}</div>
      )}

      {loading && !entries ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted flex items-center justify-center gap-2">
          <Loader2 className="animate-spin" size={16} /> Loading audit entries...
        </div>
      ) : (
        <div className="bg-argus-card border border-argus-border rounded-lg divide-y divide-argus-border">
          {(!entries || entries.length === 0) ? (
            <div className="p-8 text-center text-argus-muted flex flex-col items-center gap-2">
              <FileText size={32} className="text-argus-border" />
              <p>No audit entries yet</p>
              <p className="text-xs">Events appear here when routes, consumers, plans or keys are created, changed or deleted through the Admin API.</p>
            </div>
          ) : (
            entries.map(entry => (
              <div key={entry.id} className="px-4 py-3 flex items-start gap-4 hover:bg-argus-bg/50">
                <div className="text-xs text-argus-muted whitespace-nowrap pt-0.5 w-20">
                  {new Date(entry.occurredAt || entry.timestamp || '').toLocaleTimeString()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{entry.action}</span>
                    <span className="text-xs bg-argus-bg px-2 py-0.5 rounded text-argus-text-secondary">
                      {entry.entityType}
                    </span>
                    <span className="text-xs font-mono text-argus-accent">{entry.entityId}</span>
                  </div>
                  {entry.detail && (
                    <p className="text-xs text-argus-muted mt-1">{entry.detail}</p>
                  )}
                  <p className="text-[10px] text-argus-muted mt-1">by {entry.actor}</p>
                </div>
                <div className="text-[10px] text-argus-muted whitespace-nowrap">
                  {new Date(entry.occurredAt || entry.timestamp || '').toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
