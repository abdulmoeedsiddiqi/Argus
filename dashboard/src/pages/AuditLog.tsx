import { useApi } from '../hooks/useApi'
import type { AuditEntry } from '../api/types'
import { FileText, RefreshCw } from 'lucide-react'

export default function AuditLog() {
  const { data: entries, loading, refetch } = useApi<AuditEntry[]>('/audit')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-argus-muted mt-1">Configuration, enforcement and audit events</p>
        </div>
        <button onClick={refetch} className="flex items-center gap-1.5 px-3 py-1.5 bg-argus-card border border-argus-border hover:border-argus-accent text-sm rounded">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted">Loading...</div>
      ) : (
        <div className="bg-argus-card border border-argus-border rounded-lg divide-y divide-argus-border">
          {(!entries || entries.length === 0) ? (
            <div className="p-8 text-center text-argus-muted flex flex-col items-center gap-2">
              <FileText size={32} className="text-argus-border" />
              <p>No audit entries yet</p>
            </div>
          ) : (
            entries.map(entry => (
              <div key={entry.id} className="px-4 py-3 flex items-start gap-4 hover:bg-argus-bg/50">
                <div className="text-xs text-argus-muted whitespace-nowrap pt-0.5 w-20">
                  {new Date(entry.timestamp).toLocaleTimeString()}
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
                  {new Date(entry.timestamp).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
