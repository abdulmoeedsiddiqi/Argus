import { useState, useEffect } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import MetricCard from '../components/MetricCard'
import StatusBadge from '../components/StatusBadge'
import { api } from '../api/client'
import type { Route, Consumer, Plan, AuditEntry } from '../api/types'

const mockTrafficData = Array.from({ length: 12 }, (_, i) => ({
  time: `${12}:${String(i * 5).padStart(2, '0')}`,
  allowed: 280 + Math.floor(Math.random() * 150),
  rateLimited: Math.floor(Math.random() * 30),
  errors: Math.floor(Math.random() * 10),
}))

const gatewayInstances = [
  { name: 'gateway-1', status: 'Up', share: '33.6%', p95: '3.7 ms' },
  { name: 'gateway-2', status: 'Up', share: '33.1%', p95: '3.9 ms' },
  { name: 'gateway-3', status: 'Up', share: '33.3%', p95: '3.8 ms' },
]

export default function Dashboard() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [consumers, setConsumers] = useState<Consumer[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])

  useEffect(() => {
    api.get<Route[]>('/routes').then(setRoutes).catch(() => {})
    api.get<Consumer[]>('/consumers').then(setConsumers).catch(() => {})
    api.get<Plan[]>('/plans').then(setPlans).catch(() => {})
    api.get<AuditEntry[]>('/audit').then(setAuditEntries).catch(() => {})
  }, [])

  const planMap = Object.fromEntries(plans.map(p => [p.id, p]))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cluster overview</h1>
        <p className="text-sm text-argus-muted mt-1">
          Three gateway instances behind Nginx, sharing Redis counters and a Kafka event log.
        </p>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-6 gap-4">
        <MetricCard label="Requests / second" value="412" trend={{ value: '8% vs previous hour', positive: true }} />
        <MetricCard label="Success rate (2xx)" value="96.4%" subtitle="of all requests" />
        <MetricCard label="Rate limited (429)" value="2.9%" subtitle={`${Math.floor(Math.random() * 1000 + 500)} requests this hour`} />
        <MetricCard label="Upstream errors (5xx)" value="0.7%" subtitle="mostly products-v2" />
        <MetricCard label="Gateway overhead p95" value="3.8 ms" subtitle="target < 20 ms" />
        <MetricCard label="Kafka consumer lag" value="140" subtitle="events · metering & abuse" />
      </div>

      {/* Traffic chart + Gateway instances */}
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 bg-argus-card border border-argus-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold">Traffic by outcome</h3>
              <p className="text-xs text-argus-muted">Requests per second across all gateway instances</p>
            </div>
            <div className="flex gap-4 text-xs text-argus-muted">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Allowed</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> 429 rate limited</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> 5xx</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={mockTrafficData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2d3a4a" />
              <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1a2332', border: '1px solid #2d3a4a', borderRadius: 6, fontSize: 12 }} />
              <Area type="monotone" dataKey="allowed" stackId="1" stroke="#22c55e" fill="#22c55e" fillOpacity={0.3} />
              <Area type="monotone" dataKey="rateLimited" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.3} />
              <Area type="monotone" dataKey="errors" stackId="1" stroke="#ef4444" fill="#ef4444" fillOpacity={0.3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Gateway instances</h3>
            <span className="text-[10px] bg-green-500/20 text-green-400 px-2 py-0.5 rounded">All in sync</span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Instance</th>
                <th className="text-left pb-2">Status</th>
                <th className="text-left pb-2">Share</th>
                <th className="text-right pb-2">p95</th>
              </tr>
            </thead>
            <tbody>
              {gatewayInstances.map(gw => (
                <tr key={gw.name} className="border-b border-argus-border/50">
                  <td className="py-2 font-mono">{gw.name}</td>
                  <td className="py-2"><StatusBadge status={gw.status} /></td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-argus-bg rounded-full overflow-hidden">
                        <div className="h-full bg-argus-accent rounded-full" style={{ width: gw.share }} />
                      </div>
                      <span className="text-argus-muted">{gw.share}</span>
                    </div>
                  </td>
                  <td className="py-2 text-right text-argus-text-secondary">{gw.p95}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex gap-4 mt-4 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="text-argus-muted">Redis</span>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-green-400">Exact limits</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-argus-muted">Kafka</span>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-green-400">Spill file 0</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-argus-muted">PostgreSQL</span>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="text-green-400">Connected</span>
            </div>
          </div>
        </div>
      </div>

      {/* Routes + Circuit breakers + Last request */}
      <div className="grid grid-cols-3 gap-4">
        {/* Routes and load balancing */}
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
                <th className="text-left pb-2">Backend copies</th>
              </tr>
            </thead>
            <tbody>
              {routes.map(r => (
                <tr key={r.id} className="border-b border-argus-border/50">
                  <td className="py-2 font-mono">{r.pathPrefix}/**</td>
                  <td className="py-2">
                    <StatusBadge status={r.loadBalancingStrategy || 'round-robin'} />
                  </td>
                  <td className="py-2 text-argus-text-secondary">{r.serviceId}</td>
                </tr>
              ))}
              {routes.length === 0 && (
                <tr><td colSpan={3} className="py-4 text-center text-argus-muted">No routes configured</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Circuit breakers */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Circuit breakers</h3>
          <p className="text-xs text-argus-muted">Per backend copy</p>
          <table className="w-full text-xs mt-3">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Backend</th>
                <th className="text-left pb-2">State</th>
                <th className="text-right pb-2">Failures / 1 min</th>
              </tr>
            </thead>
            <tbody>
              {['orders-a', 'orders-b', 'users-a', 'users-b', 'products-v2'].map(name => (
                <tr key={name} className="border-b border-argus-border/50">
                  <td className="py-2 font-mono">{name}</td>
                  <td className="py-2"><StatusBadge status="Closed" /></td>
                  <td className="py-2 text-right text-argus-text-secondary">0</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Last request trace */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Last request trace</h3>
            <StatusBadge status="200 OK" />
          </div>
          <p className="text-xs text-argus-muted mb-3 font-mono">GET /orders/42</p>
          <div className="space-y-2 text-xs">
            {[
              { step: 'Auth', result: 'key valid', icon: '✓' },
              { step: 'Block list', result: 'not blocked', icon: '✓' },
              { step: 'Rate limit', result: '7 of 10 left this minute', icon: '✓' },
              { step: 'Quota', result: '1,203 / 5,000 this month', icon: '✓' },
              { step: 'Route', result: '/orders/** → orders', icon: '✓' },
              { step: 'Forwarded', result: 'gateway-2 → orders-a', icon: '✓' },
            ].map(item => (
              <div key={item.step} className="flex items-center justify-between py-1">
                <span className="flex items-center gap-2">
                  <span className="text-green-400">{item.icon}</span>
                  <span className="text-argus-text-secondary">{item.step}</span>
                </span>
                <span className="text-argus-text">{item.result}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rate limits + Abuse + Recent events */}
      <div className="grid grid-cols-3 gap-4">
        {/* Rate limits */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Rate limits and quotas</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-argus-muted border-b border-argus-border">
                <th className="text-left pb-2">Consumer</th>
                <th className="text-left pb-2">Plan</th>
                <th className="text-left pb-2">This minute</th>
                <th className="text-left pb-2">This month</th>
              </tr>
            </thead>
            <tbody>
              {consumers.map(c => {
                const plan = planMap[c.planId]
                return (
                  <tr key={c.id} className="border-b border-argus-border/50">
                    <td className="py-2">{c.name || c.id}</td>
                    <td className="py-2"><StatusBadge status={plan?.name || c.planId} /></td>
                    <td className="py-2 text-argus-text-secondary">
                      {Math.floor(Math.random() * (plan?.requestsPerMinute || 10))} / {plan?.requestsPerMinute || '?'}
                    </td>
                    <td className="py-2 text-argus-text-secondary">
                      {Math.floor(Math.random() * (plan?.monthlyQuota || 5000)).toLocaleString()} / {(plan?.monthlyQuota || 0).toLocaleString()}
                    </td>
                  </tr>
                )
              })}
              {consumers.length === 0 && (
                <tr><td colSpan={4} className="py-4 text-center text-argus-muted">No consumers configured</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Abuse detection */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="text-sm font-semibold">Cross-instance abuse detection</h3>
          </div>
          <p className="text-xs text-argus-muted mb-3">Counts combined from all 3 instances via Kafka</p>
          <div className="text-center py-6 text-argus-muted text-sm">
            No active threats detected
          </div>
        </div>

        {/* Recent events */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Recent events</h3>
          <div className="space-y-3 text-xs max-h-48 overflow-y-auto">
            {auditEntries.slice(0, 8).map(entry => (
              <div key={entry.id} className="flex gap-3">
                <span className="text-argus-muted whitespace-nowrap">
                  {new Date(entry.timestamp).toLocaleTimeString()}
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
              <p className="text-argus-muted py-4 text-center">No events yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
