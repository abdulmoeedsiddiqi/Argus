import { useEffect, useRef, useState } from 'react'
import { Gauge, Play, Square, RotateCcw, Save, Key, CheckCircle, XCircle, ArrowRight } from 'lucide-react'
import { useApi } from '../hooks/useApi'
import { api } from '../api/client'
import type { Consumer, Plan, IssuedKey } from '../api/types'

interface Shot { n: number; status: number; ms: number }
interface Bucket { bucket: string; route: string; remaining: number; ttlSeconds: number }
type Note = { kind: 'ok' | 'err' | 'info'; text: string } | null

const ENDPOINTS = [
  { route: 'users', path: '/api/users' },
  { route: 'products', path: '/api/products' },
  { route: 'orders', path: '/api/orders' },
]

const KEY_STORE = 'argus_lab_keys'
const PROPAGATION_MS = 1200

function loadKeys(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(KEY_STORE) || '{}') } catch { return {} }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const inputCls = 'w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent'

export default function RateLimitLab() {
  const { data: consumers, refetch: refetchConsumers } = useApi<Consumer[]>('/consumers')
  const { data: plans, refetch: refetchPlans } = useApi<Plan[]>('/plans')

  const [consumerId, setConsumerId] = useState('')
  const [keys, setKeys] = useState<Record<string, string>>(loadKeys)
  const [capacity, setCapacity] = useState(10)
  const [periodSec, setPeriodSec] = useState(60)
  const [endpoint, setEndpoint] = useState(ENDPOINTS[0])
  const [count, setCount] = useState(15)
  const [shots, setShots] = useState<Shot[]>([])
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [buckets, setBuckets] = useState<Bucket[]>([])
  const [note, setNote] = useState<Note>(null)
  const stopRef = useRef(false)

  const consumer = consumers?.find(c => c.id === consumerId)
  const plan = plans?.find(p => p.id === consumer?.planId)
  const apiKey = keys[consumerId] || ''
  // The limit is checked before routing, so the gateway keys the bucket by consumer with route
  // "unknown": one budget shared by all endpoints. Prefer a per-route bucket if one ever exists.
  const bucket = buckets.find(b => b.route === endpoint.route) ?? buckets.find(b => b.route === 'unknown')

  useEffect(() => {
    if (!consumerId && consumers?.length) setConsumerId(consumers[0].id)
  }, [consumers, consumerId])

  useEffect(() => {
    if (plan) {
      setCapacity(plan.rateCapacity)
      setPeriodSec(Math.round(plan.ratePeriodMs / 1000))
    }
  }, [plan?.id, plan?.rateCapacity, plan?.ratePeriodMs])

  // Live monitor: read the shared Redis counters once a second.
  useEffect(() => {
    if (!consumerId) return
    let alive = true
    const tick = async () => {
      try {
        const r = await fetch(`/gateway/internal/rate-limit/peek?consumer=${encodeURIComponent(consumerId)}`)
        if (r.ok && alive) setBuckets(await r.json())
      } catch { /* gateway restarting: keep the last reading */ }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => { alive = false; clearInterval(id) }
  }, [consumerId])

  function saveKey(value: string) {
    const next = { ...keys, [consumerId]: value.trim() }
    setKeys(next)
    localStorage.setItem(KEY_STORE, JSON.stringify(next))
  }

  async function resetCounter(silent = false) {
    const r = await fetch(`/gateway/internal/rate-limit/reset?consumer=${encodeURIComponent(consumerId)}`, { method: 'POST' })
    setShots([])
    if (!silent) {
      setNote(r.ok
        ? { kind: 'ok', text: 'Counter reset. The next request starts a fresh window.' }
        : { kind: 'err', text: `Reset failed (HTTP ${r.status})` })
    }
  }

  async function run(action: () => Promise<string>) {
    setBusy(true)
    setNote({ kind: 'info', text: 'Saving and pushing to the gateways…' })
    try {
      setNote({ kind: 'ok', text: await action() })
    } catch (e) {
      setNote({ kind: 'err', text: e instanceof Error ? e.message : 'Request failed' })
    } finally {
      setBusy(false)
    }
  }

  const applyLimit = () => run(async () => {
    if (!plan) throw new Error('This consumer has no plan')
    await api.put(`/plans/${plan.id}`, { ...plan, rateCapacity: capacity, ratePeriodMs: periodSec * 1000 })
    await refetchPlans()
    await sleep(PROPAGATION_MS)
    await resetCounter(true)
    return `Plan "${plan.name}" now allows ${capacity} requests per ${periodSec}s. Pushed live to all 3 gateways, no restart.`
  })

  const changePlan = (planId: string) => run(async () => {
    if (!consumer) throw new Error('Pick a consumer')
    await api.put(`/consumers/${consumer.id}`, { id: consumer.id, name: consumer.name, planId })
    await refetchConsumers()
    await sleep(PROPAGATION_MS)
    await resetCounter(true)
    const p = plans?.find(x => x.id === planId)
    return `${consumer.name} moved to plan "${p?.name ?? planId}". Gateways updated live.`
  })

  const issueKey = () => run(async () => {
    const k = await api.post<IssuedKey>(`/consumers/${consumerId}/keys`)
    saveKey(k.fullKey)
    await sleep(PROPAGATION_MS)
    return 'New API key issued for this consumer and filled in.'
  })

  async function fire() {
    if (!apiKey) {
      setNote({ kind: 'err', text: 'Paste or issue an API key for this consumer first.' })
      return
    }
    setRunning(true)
    setShots([])
    setNote(null)
    stopRef.current = false
    const acc: Shot[] = []
    for (let i = 1; i <= count && !stopRef.current; i++) {
      const t0 = performance.now()
      let status = 0
      try {
        const r = await fetch(`/gateway${endpoint.path}`, { headers: { 'X-API-Key': apiKey, Accept: 'application/json' } })
        status = r.status
      } catch { status = 0 }
      acc.push({ n: i, status, ms: Math.round(performance.now() - t0) })
      setShots([...acc])
      await sleep(60)
    }
    setRunning(false)
  }

  const allowed = shots.filter(s => s.status >= 200 && s.status < 300).length
  const blocked = shots.filter(s => s.status === 429).length
  const other = shots.length - allowed - blocked
  const firstBlocked = shots.find(s => s.status === 429)?.n
  const limit = plan?.rateCapacity ?? 0
  const remaining = bucket ? bucket.remaining : limit
  const usedPct = limit ? Math.min(100, ((limit - remaining) / limit) * 100) : 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Gauge size={22} /> Live rate limiting</h1>
        <p className="text-sm text-argus-muted mt-1">
          Change a limit while the gateway is running, send traffic, and watch the gateway allow and then block it (FR-08)
        </p>
      </div>

      {note && (
        <div className={`rounded-lg px-4 py-3 text-sm border ${
          note.kind === 'ok' ? 'bg-green-500/10 border-green-500/30 text-green-300'
            : note.kind === 'err' ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-argus-card border-argus-border text-argus-text-secondary'
        }`}>{note.text}</div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {/* 1. Set the limit */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold">1 · Set the limit (at runtime)</h3>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Consumer</label>
            <select value={consumerId} onChange={e => { setConsumerId(e.target.value); setShots([]) }} className={inputCls}>
              {(consumers || []).map(c => <option key={c.id} value={c.id}>{c.name} ({c.id})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-argus-muted mb-1">Plan of this consumer</label>
            <select value={consumer?.planId || ''} disabled={busy} onChange={e => changePlan(e.target.value)} className={inputCls}>
              {(plans || []).map(p => (
                <option key={p.id} value={p.id}>{p.name}: {p.rateCapacity} req / {Math.round(p.ratePeriodMs / 1000)}s</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-argus-muted mb-1">Requests allowed</label>
              <input type="number" min={1} value={capacity} onChange={e => setCapacity(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs text-argus-muted mb-1">Per (seconds)</label>
              <input type="number" min={1} value={periodSec} onChange={e => setPeriodSec(Number(e.target.value))} className={inputCls} />
            </div>
          </div>
          <button onClick={applyLimit} disabled={busy || !plan}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-argus-accent hover:bg-argus-accent-hover text-white text-sm rounded disabled:opacity-50">
            <Save size={14} /> Apply limit to plan "{plan?.name ?? '…'}"
          </button>
          <p className="text-[11px] text-argus-muted">Saved by the Admin API, published on Kafka, and applied by every gateway instance within about a second.</p>
        </div>

        {/* 2. Fire traffic */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold">2 · Send traffic through the gateway</h3>
          <div>
            <label className="block text-xs text-argus-muted mb-1">API key of {consumer?.name ?? 'consumer'} (X-API-Key)</label>
            <div className="flex gap-2">
              <input value={apiKey} onChange={e => saveKey(e.target.value)} placeholder="ak_live_..." className={`${inputCls} font-mono text-xs`} />
              <button onClick={issueKey} disabled={busy || !consumerId} title="Issue a new key for this consumer"
                className="flex items-center gap-1 px-2 text-xs bg-argus-bg border border-argus-border rounded hover:border-argus-accent whitespace-nowrap disabled:opacity-50">
                <Key size={12} /> Issue
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-argus-muted mb-1">Endpoint</label>
              <select value={endpoint.route} onChange={e => setEndpoint(ENDPOINTS.find(x => x.route === e.target.value)!)} className={inputCls}>
                {ENDPOINTS.map(x => <option key={x.route} value={x.route}>GET {x.path}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-argus-muted mb-1">Number of requests</label>
              <input type="number" min={1} max={500} value={count} onChange={e => setCount(Number(e.target.value))} className={inputCls} />
            </div>
          </div>
          <div className="flex gap-2">
            {running ? (
              <button onClick={() => { stopRef.current = true }}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded">
                <Square size={14} /> Stop
              </button>
            ) : (
              <button onClick={fire} disabled={busy}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded font-medium disabled:opacity-50">
                <Play size={14} /> Send {count} requests
              </button>
            )}
            <button onClick={() => resetCounter()} disabled={running || busy} title="Clear this consumer's counters in Redis"
              className="flex items-center gap-1 px-3 py-2 text-sm bg-argus-bg border border-argus-border rounded hover:border-argus-accent disabled:opacity-50">
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          <p className="text-[11px] text-argus-muted">Requests go to http://localhost:8080 (Nginx), which spreads them over the 3 gateway instances.</p>
        </div>

        {/* 3. Live counter */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold">3 · Live counter in Redis (shared by all gateways)</h3>
          <div className="text-center py-2">
            <div className="text-5xl font-bold tabular-nums">
              <span className={remaining === 0 ? 'text-red-400' : 'text-green-400'}>{remaining}</span>
              <span className="text-argus-muted text-2xl"> / {limit}</span>
            </div>
            <div className="text-xs text-argus-muted mt-1">requests left for {consumer?.name ?? 'this consumer'} in this window (all endpoints)</div>
          </div>
          <div className="h-2.5 bg-argus-bg rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-300 ${remaining === 0 ? 'bg-red-500' : 'bg-argus-accent'}`} style={{ width: `${usedPct}%` }} />
          </div>
          <div className="text-xs text-argus-muted text-center">
            {bucket
              ? <>window resets in <span className="text-argus-text font-medium">{Math.max(0, bucket.ttlSeconds)}s</span></>
              : 'no requests in the current window'}
          </div>
          <div className="border-t border-argus-border pt-2 space-y-1">
            {buckets.length === 0 && <div className="text-[11px] text-argus-muted">No active buckets for this consumer.</div>}
            {buckets.map(b => (
              <div key={b.bucket} className="flex justify-between text-[11px] font-mono">
                <span className="text-argus-muted">{b.bucket}{b.route === 'unknown' ? ' (all endpoints)' : ''}</span>
                <span className="text-argus-text">{b.remaining} left · {b.ttlSeconds}s</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="bg-argus-card border border-argus-border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Results: what the gateway decided for each request</h3>
          <div className="flex gap-4 text-sm">
            <span className="text-green-400">Allowed (200): <b>{allowed}</b></span>
            <span className="text-red-400">Blocked (429): <b>{blocked}</b></span>
            {other > 0 && <span className="text-yellow-400">Other: <b>{other}</b></span>}
          </div>
        </div>

        {shots.length === 0 ? (
          <div className="text-sm text-argus-muted text-center py-6">Press "Send requests" to start.</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {shots.map(s => (
              <div key={s.n} title={`#${s.n}: HTTP ${s.status || 'error'} in ${s.ms} ms`}
                className={`w-10 h-10 rounded flex flex-col items-center justify-center text-[10px] font-medium ${
                  s.status >= 200 && s.status < 300 ? 'bg-green-500/20 text-green-300 border border-green-500/40'
                    : s.status === 429 ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                }`}>
                <span className="text-argus-muted">#{s.n}</span>
                <span>{s.status || 'ERR'}</span>
              </div>
            ))}
          </div>
        )}

        {!running && shots.length > 0 && (
          blocked > 0 ? (
            <div className="flex items-start gap-2 text-sm bg-green-500/10 border border-green-500/30 rounded p-3">
              <CheckCircle size={18} className="text-green-400 mt-0.5 flex-shrink-0" />
              <div>
                <div className="text-green-300 font-medium">Rate limit enforced by the gateway</div>
                <div className="text-argus-text-secondary text-xs mt-0.5">
                  The plan allows {limit} requests per {Math.round((plan?.ratePeriodMs ?? 0) / 1000)}s. The gateway let {allowed} through,
                  then answered 429 Too Many Requests from request #{firstBlocked} onwards.
                  {allowed !== limit && ' (Fewer than the limit got through because some of this window was already used. Press Reset for a clean run.)'}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-sm bg-argus-bg border border-argus-border rounded p-3">
              <XCircle size={18} className="text-argus-muted mt-0.5 flex-shrink-0" />
              <div className="text-argus-text-secondary text-xs">
                No request was blocked: {allowed} requests fit inside the limit of {limit}. Send more requests than the limit to see 429s.
              </div>
            </div>
          )
        )}
      </div>

      {/* How it works */}
      <div className="bg-argus-card border border-argus-border rounded-lg p-4">
        <h3 className="text-sm font-semibold mb-3">How a limit change reaches the gateway</h3>
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {['This page', 'Admin API + PostgreSQL', 'Kafka config topic', 'Gateway ×3 (plan table)', 'Redis counter per consumer + route'].map((step, i, all) => (
            <div key={step} className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded border border-argus-border bg-argus-bg text-argus-text">{step}</span>
              {i < all.length - 1 && <ArrowRight size={14} className="text-argus-muted" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
