import { Shield, AlertTriangle } from 'lucide-react'

export default function Abuse() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Abuse & Blocks</h1>
        <p className="text-sm text-argus-muted mt-1">
          Cross-instance abuse detection: counts combined from all 3 instances via Kafka
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-green-400">0</div>
          <div className="text-sm text-argus-muted mt-1">Currently blocked</div>
        </div>
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-argus-text">0</div>
          <div className="text-sm text-argus-muted mt-1">Blocked today</div>
        </div>
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-argus-text">0</div>
          <div className="text-sm text-argus-muted mt-1">Failed auths / min</div>
        </div>
      </div>

      <div className="bg-argus-card border border-argus-border rounded-lg p-4">
        <h3 className="text-sm font-semibold mb-3">Detection rules</h3>
        <div className="space-y-3">
          {[
            { name: 'Failed authentication burst', threshold: '50 failed auths / minute across all instances', action: 'Block key on all gateways' },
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
          <p className="text-sm font-medium text-argus-text">No active threats</p>
          <p className="text-xs mt-1">The abuse detection service monitors all gateway instances through Kafka events</p>
        </div>
      </div>
    </div>
  )
}
