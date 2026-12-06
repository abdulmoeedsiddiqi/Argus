import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { getToken } from '../api/client'
import {
  Send, Save, Trash2, Plus, History, Folder, Copy, Check,
  ChevronRight, ChevronDown, FileJson, Code2, X, Loader2,
} from 'lucide-react'

/**
 * A Postman-like API testing workbench for Argus.
 *
 * All state (history, saved requests, scratch request) lives in localStorage; no backend
 * persistence. The request goes through the Vite proxy (/gateway → :8080, /admin → :9000), so
 * CORS never bites. Only HTTP methods and a plain request body are supported — no cookies,
 * no file uploads.
 */

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'

interface KV {
  id: string
  key: string
  value: string
  enabled: boolean
}

type AuthKind = 'none' | 'apikey' | 'bearer'

interface Authn {
  kind: AuthKind
  apiKey: string
  bearer: string
}

interface ReqDraft {
  method: Method
  url: string
  params: KV[]
  headers: KV[]
  body: string
  bodyType: 'json' | 'text' | 'none'
  auth: Authn
}

interface SavedRequest extends ReqDraft {
  id: string
  name: string
  updatedAt: number
}

interface HistoryEntry {
  id: string
  method: Method
  url: string
  status: number
  elapsedMs: number
  sentAt: number
}

interface SentResponse {
  status: number
  statusText: string
  headers: Record<string, string>
  body: string
  elapsedMs: number
  sizeBytes: number
}

const METHODS: Method[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

const METHOD_COLOR: Record<Method, string> = {
  GET:     '#34d399',
  POST:    '#fbbf24',
  PUT:     '#4f8cff',
  PATCH:   '#a78bfa',
  DELETE:  '#f87171',
  HEAD:    '#64748b',
  OPTIONS: '#64748b',
}

const emptyKV = (): KV => ({ id: crypto.randomUUID(), key: '', value: '', enabled: true })

const DEFAULT_DRAFT: ReqDraft = {
  method: 'GET',
  url: 'http://localhost:8080/api/orders/42',
  params: [emptyKV()],
  headers: [{ id: crypto.randomUUID(), key: 'Accept', value: 'application/json', enabled: true }, emptyKV()],
  body: '{\n  "key": "value"\n}',
  bodyType: 'json',
  auth: { kind: 'apikey', apiKey: '', bearer: '' },
}

const LS_DRAFT   = 'argus.playground.draft'
const LS_SAVED   = 'argus.playground.saved'
const LS_HISTORY = 'argus.playground.history'

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function saveJSON(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore quota */ }
}

/** Replace localhost URLs with the Vite-proxy prefix so CORS and auth cookies stay out of play. */
function toProxyUrl(raw: string): string {
  return raw
    .replace(/^https?:\/\/localhost:8080/, '/gateway')
    .replace(/^https?:\/\/localhost:9000/, '')
}

/** Assemble the final URL with the enabled query params appended. */
function assembleUrl(url: string, params: KV[]): string {
  const enabled = params.filter(p => p.enabled && p.key.trim().length > 0)
  if (enabled.length === 0) return url
  const [base, existingQuery = ''] = url.split('?', 2)
  const search = new URLSearchParams(existingQuery)
  for (const p of enabled) search.append(p.key, p.value)
  return base + '?' + search.toString()
}

function statusColor(status: number): string {
  if (status === 0) return '#64748b'
  if (status < 300) return '#34d399'
  if (status < 400) return '#4f8cff'
  if (status < 500) return '#fbbf24'
  return '#f87171'
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(2)} MB`
}

function prettyJson(text: string): { pretty: string; isJson: boolean } {
  try { return { pretty: JSON.stringify(JSON.parse(text), null, 2), isJson: true } }
  catch { return { pretty: text, isJson: false } }
}

export default function ApiPlayground() {
  const [draft, setDraft] = useState<ReqDraft>(() => loadJSON(LS_DRAFT, DEFAULT_DRAFT))
  const [saved, setSaved] = useState<SavedRequest[]>(() => loadJSON(LS_SAVED, []))
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadJSON(LS_HISTORY, []))
  const [reqTab, setReqTab] = useState<'params' | 'headers' | 'body' | 'auth'>('params')
  const [resTab, setResTab] = useState<'body' | 'headers'>('body')
  const [sending, setSending] = useState(false)
  const [response, setResponse] = useState<SentResponse | null>(null)
  const [networkError, setNetworkError] = useState<string>('')
  const [showHistory, setShowHistory] = useState(true)
  const [showSaved, setShowSaved] = useState(true)
  const [copied, setCopied] = useState<'none' | 'response' | 'curl'>('none')

  // Persist
  useEffect(() => saveJSON(LS_DRAFT, draft), [draft])
  useEffect(() => saveJSON(LS_SAVED, saved), [saved])
  useEffect(() => saveJSON(LS_HISTORY, history), [history])

  const patch = (p: Partial<ReqDraft>) => setDraft(d => ({ ...d, ...p }))
  const patchKV = (
    field: 'params' | 'headers',
    id: string,
    p: Partial<KV>,
  ) => setDraft(d => ({ ...d, [field]: d[field].map(row => row.id === id ? { ...row, ...p } : row) }))
  const addKV = (field: 'params' | 'headers') =>
    setDraft(d => ({ ...d, [field]: [...d[field], emptyKV()] }))
  const removeKV = (field: 'params' | 'headers', id: string) =>
    setDraft(d => ({ ...d, [field]: d[field].filter(row => row.id !== id) }))

  const finalUrl = useMemo(() => assembleUrl(draft.url, draft.params), [draft.url, draft.params])

  // Build headers for both display and the actual fetch.
  const effectiveHeaders = useMemo<Record<string, string>>(() => {
    const out: Record<string, string> = {}
    for (const h of draft.headers) {
      if (h.enabled && h.key.trim().length > 0) out[h.key.trim()] = h.value
    }
    if (draft.auth.kind === 'apikey' && draft.auth.apiKey) {
      out['X-API-Key'] = draft.auth.apiKey
    } else if (draft.auth.kind === 'bearer' && draft.auth.bearer) {
      out['Authorization'] = `Bearer ${draft.auth.bearer}`
    }
    // Auto-inject the dashboard's admin token for /admin requests when no auth is set
    if (!out['Authorization'] && !out['X-API-Key'] && draft.url.includes('localhost:9000')) {
      const dashboardToken = getToken()
      if (dashboardToken) out['Authorization'] = `Bearer ${dashboardToken}`
    }
    if (draft.bodyType === 'json' && draft.body && !out['Content-Type']) {
      out['Content-Type'] = 'application/json'
    }
    return out
  }, [draft])

  const curl = useMemo(() => {
    const parts = [`curl -i -X ${draft.method} '${finalUrl}'`]
    for (const [k, v] of Object.entries(effectiveHeaders)) {
      parts.push(`-H '${k}: ${v}'`)
    }
    if (draft.bodyType !== 'none' && draft.body.trim().length > 0) {
      parts.push(`--data '${draft.body.replace(/'/g, "'\\''")}'`)
    }
    return parts.join(' \\\n  ')
  }, [draft, finalUrl, effectiveHeaders])

  async function send() {
    setSending(true)
    setNetworkError('')
    setResponse(null)
    const started = performance.now()
    try {
      const init: RequestInit = { method: draft.method, headers: effectiveHeaders }
      if (draft.bodyType !== 'none' && draft.method !== 'GET' && draft.method !== 'HEAD') {
        init.body = draft.body
      }
      const res = await fetch(toProxyUrl(finalUrl), init)
      const text = await res.text()
      const elapsed = Math.round(performance.now() - started)
      const headersOut: Record<string, string> = {}
      res.headers.forEach((v, k) => { headersOut[k] = v })
      const parsed: SentResponse = {
        status: res.status,
        statusText: res.statusText,
        headers: headersOut,
        body: text,
        elapsedMs: elapsed,
        sizeBytes: new Blob([text]).size,
      }
      setResponse(parsed)
      setResTab('body')
      setHistory(h => [{
        id: crypto.randomUUID(),
        method: draft.method,
        url: finalUrl,
        status: res.status,
        elapsedMs: elapsed,
        sentAt: Date.now(),
      }, ...h].slice(0, 50))
    } catch (err) {
      setNetworkError(err instanceof Error ? err.message : String(err))
    } finally {
      setSending(false)
    }
  }

  function saveCurrent() {
    const name = prompt('Save request as…', `${draft.method} ${new URL(finalUrl, 'http://x/').pathname}`)
    if (!name) return
    const entry: SavedRequest = { ...draft, id: crypto.randomUUID(), name, updatedAt: Date.now() }
    setSaved(s => [entry, ...s])
  }

  function loadSaved(id: string) {
    const entry = saved.find(s => s.id === id)
    if (!entry) return
    const { id: _ignored, name: _n, updatedAt: _u, ...rest } = entry
    setDraft(rest)
    setResponse(null)
  }

  function deleteSaved(id: string) {
    setSaved(s => s.filter(x => x.id !== id))
  }

  function loadHistory(entry: HistoryEntry) {
    setDraft(d => ({ ...d, method: entry.method, url: entry.url }))
  }

  function copyText(text: string, which: 'response' | 'curl') {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(which)
      setTimeout(() => setCopied('none'), 1200)
    })
  }

  const bodyPretty = response ? prettyJson(response.body) : { pretty: '', isJson: false }

  return (
    <div className="animate-fade-in">
      <div className="mb-5">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">API Playground</h1>
        <p className="text-sm text-argus-text-secondary mt-1">
          A Postman-style workbench to craft, send and inspect requests through the gateway and
          Admin API. Everything stays in your browser.
        </p>
      </div>

      <div className="grid grid-cols-[260px_1fr] gap-4 min-h-[700px]">
        {/* ---------------- LEFT RAIL: history + saved ---------------- */}
        <aside className="argus-card p-3 overflow-y-auto max-h-[760px]">
          <Section
            icon={<History size={14} />}
            label="History"
            count={history.length}
            open={showHistory}
            onToggle={() => setShowHistory(v => !v)}
            right={
              history.length > 0 && (
                <button
                  onClick={() => setHistory([])}
                  className="text-[10px] text-argus-muted hover:text-argus-danger"
                  title="Clear history"
                >
                  Clear
                </button>
              )
            }
          >
            {history.length === 0 ? (
              <EmptyHint text="Sent requests appear here." />
            ) : (
              history.slice(0, 20).map(h => (
                <button
                  key={h.id}
                  onClick={() => loadHistory(h)}
                  className="w-full text-left px-2 py-1.5 rounded-md hover:bg-argus-card-elevated group transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <MethodTag method={h.method} />
                    <span className="text-[10px] num font-medium" style={{ color: statusColor(h.status) }}>
                      {h.status || '—'}
                    </span>
                    <span className="text-[10px] text-argus-muted ml-auto num">{h.elapsedMs} ms</span>
                  </div>
                  <div className="text-[11px] text-argus-text-secondary truncate mt-0.5 font-mono">
                    {new URL(h.url, 'http://x/').pathname + new URL(h.url, 'http://x/').search}
                  </div>
                </button>
              ))
            )}
          </Section>

          <div className="h-3" />

          <Section
            icon={<Folder size={14} />}
            label="Saved"
            count={saved.length}
            open={showSaved}
            onToggle={() => setShowSaved(v => !v)}
            right={
              <button
                onClick={saveCurrent}
                className="text-[11px] text-argus-accent hover:text-white flex items-center gap-1"
                title="Save current request"
              >
                <Plus size={11} /> Save
              </button>
            }
          >
            {saved.length === 0 ? (
              <EmptyHint text="Click Save on a request to keep it." />
            ) : (
              saved.map(s => (
                <div
                  key={s.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-argus-card-elevated group"
                >
                  <button onClick={() => loadSaved(s.id)} className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2">
                      <MethodTag method={s.method} />
                      <span className="text-[11px] text-argus-text truncate">{s.name}</span>
                    </div>
                  </button>
                  <button
                    onClick={() => deleteSaved(s.id)}
                    className="opacity-0 group-hover:opacity-100 text-argus-muted hover:text-argus-danger"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))
            )}
          </Section>
        </aside>

        {/* ---------------- MAIN WORKBENCH ---------------- */}
        <section className="space-y-4 min-w-0">
          {/* Address bar */}
          <div className="argus-card p-3">
            <div className="flex gap-2">
              <select
                value={draft.method}
                onChange={e => patch({ method: e.target.value as Method })}
                className="bg-argus-bg border border-argus-border rounded-lg px-3 py-2 text-sm font-mono font-semibold focus:outline-none focus:border-argus-accent"
                style={{ color: METHOD_COLOR[draft.method], width: 110 }}
              >
                {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              <input
                value={draft.url}
                onChange={e => patch({ url: e.target.value })}
                placeholder="http://localhost:8080/api/..."
                className="flex-1 bg-argus-bg border border-argus-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-argus-accent"
                onKeyDown={e => { if (e.key === 'Enter' && !sending) send() }}
              />
              <button
                onClick={send}
                disabled={sending || !draft.url.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #4f8cff 0%, #3b74e8 100%)' }}
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                {sending ? 'Sending…' : 'Send'}
              </button>
              <button
                onClick={saveCurrent}
                className="px-3 py-2 rounded-lg text-sm bg-argus-card-elevated border border-argus-border hover:border-argus-accent"
                title="Save this request"
              >
                <Save size={14} />
              </button>
            </div>

            {/* Request tabs */}
            <div className="mt-4">
              <TabRow
                tabs={[
                  { k: 'params',  label: 'Params',  count: draft.params.filter(p => p.enabled && p.key).length },
                  { k: 'headers', label: 'Headers', count: Object.keys(effectiveHeaders).length },
                  { k: 'body',    label: 'Body',    hint: draft.bodyType === 'none' ? undefined : draft.bodyType },
                  { k: 'auth',    label: 'Auth',    hint: draft.auth.kind !== 'none' ? draft.auth.kind : undefined },
                ]}
                active={reqTab}
                onChange={(k) => setReqTab(k as typeof reqTab)}
              />
              <div className="pt-3">
                {reqTab === 'params' && (
                  <KVEditor
                    rows={draft.params}
                    onChange={(id, p) => patchKV('params', id, p)}
                    onAdd={() => addKV('params')}
                    onRemove={(id) => removeKV('params', id)}
                    keyPlaceholder="name"
                    valuePlaceholder="value"
                  />
                )}
                {reqTab === 'headers' && (
                  <KVEditor
                    rows={draft.headers}
                    onChange={(id, p) => patchKV('headers', id, p)}
                    onAdd={() => addKV('headers')}
                    onRemove={(id) => removeKV('headers', id)}
                    keyPlaceholder="Header"
                    valuePlaceholder="Value"
                  />
                )}
                {reqTab === 'body' && (
                  <BodyEditor
                    bodyType={draft.bodyType}
                    body={draft.body}
                    onType={(t) => patch({ bodyType: t })}
                    onBody={(b) => patch({ body: b })}
                  />
                )}
                {reqTab === 'auth' && (
                  <AuthEditor
                    auth={draft.auth}
                    onChange={(a) => patch({ auth: a })}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Response pane */}
          <div className="argus-card p-3 min-h-[320px]">
            <div className="flex items-center gap-3 border-b border-argus-border pb-3 mb-3">
              <h3 className="text-[13px] font-semibold tracking-tight">Response</h3>
              {response && (
                <div className="flex items-center gap-4 text-xs">
                  <StatusPill status={response.status} statusText={response.statusText} />
                  <span className="text-argus-muted">
                    Time <span className="text-argus-text num">{response.elapsedMs} ms</span>
                  </span>
                  <span className="text-argus-muted">
                    Size <span className="text-argus-text num">{formatBytes(response.sizeBytes)}</span>
                  </span>
                  {response.headers['x-argus-upstream'] && (
                    <span className="text-argus-muted">
                      Upstream <span className="text-argus-text font-mono">{response.headers['x-argus-upstream']}</span>
                    </span>
                  )}
                </div>
              )}
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => copyText(curl, 'curl')}
                  className="text-[11px] text-argus-muted hover:text-argus-accent flex items-center gap-1"
                  title="Copy as curl"
                >
                  {copied === 'curl' ? <Check size={12} /> : <Copy size={12} />} Copy as curl
                </button>
                {response && (
                  <button
                    onClick={() => copyText(response.body, 'response')}
                    className="text-[11px] text-argus-muted hover:text-argus-accent flex items-center gap-1"
                  >
                    {copied === 'response' ? <Check size={12} /> : <Copy size={12} />} Copy body
                  </button>
                )}
              </div>
            </div>

            {networkError && (
              <div className="bg-argus-danger-soft border border-argus-danger/40 text-[#fca5a5] text-xs rounded-lg px-3 py-2 flex items-start gap-2">
                <X size={14} className="mt-[2px] shrink-0" />
                <div>
                  <div className="font-medium">Request failed before sending or during transit</div>
                  <div className="font-mono mt-0.5 opacity-80">{networkError}</div>
                </div>
              </div>
            )}

            {!response && !networkError && !sending && (
              <div className="text-sm text-argus-muted py-16 text-center">
                Craft a request above and press <kbd className="px-1.5 py-0.5 bg-argus-bg border border-argus-border rounded text-[11px]">Enter</kbd>
                {' '}or <span className="text-argus-accent">Send</span>.
              </div>
            )}

            {response && (
              <>
                <TabRow
                  tabs={[
                    { k: 'body', label: 'Body', hint: bodyPretty.isJson ? 'json' : 'text' },
                    { k: 'headers', label: 'Headers', count: Object.keys(response.headers).length },
                  ]}
                  active={resTab}
                  onChange={(k) => setResTab(k as typeof resTab)}
                />
                <div className="pt-3">
                  {resTab === 'body' && (
                    <pre className="text-[12px] leading-relaxed font-mono bg-argus-bg border border-argus-border rounded-lg p-3 max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
                      {bodyPretty.pretty || <span className="text-argus-muted">(empty body)</span>}
                    </pre>
                  )}
                  {resTab === 'headers' && (
                    <div className="bg-argus-bg border border-argus-border rounded-lg overflow-hidden">
                      <table className="w-full text-[12px]">
                        <tbody>
                          {Object.entries(response.headers).map(([k, v]) => (
                            <tr key={k} className="border-b border-argus-border/60 last:border-0">
                              <td className="px-3 py-1.5 text-argus-text-secondary font-mono w-56">{k}</td>
                              <td className="px-3 py-1.5 text-argus-text font-mono break-all">{v}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

/* ---------- Small subcomponents ---------- */

function Section({
  icon, label, count, open, onToggle, right, children,
}: {
  icon: React.ReactNode
  label: string
  count?: number
  open: boolean
  onToggle: () => void
  right?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-center gap-2 px-1 py-1">
        <button onClick={onToggle} className="flex items-center gap-1.5 text-[11px] text-argus-text-secondary hover:text-argus-text font-medium uppercase tracking-wider">
          {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          {icon}
          {label}
          {typeof count === 'number' && (
            <span className="text-[10px] bg-argus-bg border border-argus-border rounded-full px-1.5 num">{count}</span>
          )}
        </button>
        <div className="ml-auto">{right}</div>
      </div>
      {open && <div className="mt-2 space-y-0.5">{children}</div>}
    </div>
  )
}

function EmptyHint({ text }: { text: string }) {
  return <div className="text-[11px] text-argus-muted px-2 py-3 italic">{text}</div>
}

function MethodTag({ method }: { method: Method }) {
  return (
    <span
      className="text-[10px] font-bold uppercase tracking-wide font-mono"
      style={{ color: METHOD_COLOR[method], width: 44 }}
    >
      {method}
    </span>
  )
}

function StatusPill({ status, statusText }: { status: number; statusText: string }) {
  return (
    <span
      className="text-[11px] font-semibold px-2 py-0.5 rounded-full num"
      style={{
        backgroundColor: statusColor(status) + '22',
        color: statusColor(status),
      }}
    >
      {status} {statusText}
    </span>
  )
}

function TabRow<T extends string>({
  tabs, active, onChange,
}: {
  tabs: { k: T; label: string; count?: number; hint?: string }[]
  active: T
  onChange: (k: T) => void
}) {
  return (
    <div className="flex items-center gap-1 border-b border-argus-border">
      {tabs.map(t => {
        const isActive = t.k === active
        return (
          <button
            key={t.k}
            onClick={() => onChange(t.k)}
            className={`px-3 py-2 text-[12px] font-medium -mb-px border-b-2 transition-colors ${
              isActive
                ? 'border-argus-accent text-argus-text'
                : 'border-transparent text-argus-muted hover:text-argus-text-secondary'
            }`}
          >
            {t.label}
            {typeof t.count === 'number' && t.count > 0 && (
              <span className="ml-1.5 text-[10px] bg-argus-card-elevated border border-argus-border rounded-full px-1.5 py-0 num text-argus-text-secondary">
                {t.count}
              </span>
            )}
            {t.hint && (
              <span className="ml-1.5 text-[10px] text-argus-muted uppercase tracking-wider">
                {t.hint}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function KVEditor({
  rows, onChange, onAdd, onRemove, keyPlaceholder, valuePlaceholder,
}: {
  rows: KV[]
  onChange: (id: string, p: Partial<KV>) => void
  onAdd: () => void
  onRemove: (id: string) => void
  keyPlaceholder: string
  valuePlaceholder: string
}) {
  return (
    <div className="border border-argus-border rounded-lg overflow-hidden">
      <table className="w-full text-[12px]">
        <thead className="bg-argus-bg">
          <tr>
            <th className="w-9 text-left px-2 py-1.5"></th>
            <th className="text-left px-2 py-1.5 text-[10px] uppercase tracking-wider text-argus-muted font-medium">Key</th>
            <th className="text-left px-2 py-1.5 text-[10px] uppercase tracking-wider text-argus-muted font-medium">Value</th>
            <th className="w-9"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id} className="border-t border-argus-border/60">
              <td className="px-2 py-1 text-center">
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={e => onChange(row.id, { enabled: e.target.checked })}
                  className="accent-argus-accent"
                />
              </td>
              <td className="px-2 py-1">
                <input
                  value={row.key}
                  onChange={e => onChange(row.id, { key: e.target.value })}
                  placeholder={keyPlaceholder}
                  className="w-full bg-transparent focus:outline-none font-mono text-argus-text placeholder:text-argus-muted/70"
                />
              </td>
              <td className="px-2 py-1">
                <input
                  value={row.value}
                  onChange={e => onChange(row.id, { value: e.target.value })}
                  placeholder={valuePlaceholder}
                  className="w-full bg-transparent focus:outline-none font-mono text-argus-text placeholder:text-argus-muted/70"
                />
              </td>
              <td className="px-2 py-1">
                <button
                  onClick={() => onRemove(row.id)}
                  className="text-argus-muted hover:text-argus-danger"
                  title="Remove row"
                >
                  <X size={13} />
                </button>
              </td>
            </tr>
          ))}
          <tr className="border-t border-argus-border/60 bg-argus-bg/40">
            <td colSpan={4} className="px-2 py-1.5">
              <button
                onClick={onAdd}
                className="flex items-center gap-1.5 text-[11px] text-argus-accent hover:text-white"
              >
                <Plus size={12} /> Add row
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function BodyEditor({
  bodyType, body, onType, onBody,
}: {
  bodyType: ReqDraft['bodyType']
  body: string
  onType: (t: ReqDraft['bodyType']) => void
  onBody: (b: string) => void
}) {
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  function formatJson() {
    try {
      onBody(JSON.stringify(JSON.parse(body || '{}'), null, 2))
    } catch {
      // Leave as-is if not parseable; user sees their invalid text with no surprise.
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-2 text-xs">
        {(['none', 'json', 'text'] as const).map(t => (
          <button
            key={t}
            onClick={() => onType(t)}
            className={`px-2.5 py-1 rounded-md ${
              bodyType === t
                ? 'bg-argus-accent-soft text-argus-accent'
                : 'text-argus-muted hover:text-argus-text'
            }`}
          >
            {t === 'none' ? 'None' : t.toUpperCase()}
          </button>
        ))}
        {bodyType === 'json' && (
          <button
            onClick={formatJson}
            className="ml-auto flex items-center gap-1 text-argus-muted hover:text-argus-accent"
            title="Pretty-print JSON"
          >
            <FileJson size={12} /> Format JSON
          </button>
        )}
      </div>
      {bodyType === 'none' ? (
        <div className="text-[12px] text-argus-muted bg-argus-bg border border-argus-border rounded-lg px-3 py-6 text-center">
          No body will be sent with this request.
        </div>
      ) : (
        <textarea
          ref={bodyRef}
          value={body}
          onChange={e => onBody(e.target.value)}
          placeholder={bodyType === 'json' ? '{\n  "key": "value"\n}' : 'Raw request body'}
          rows={10}
          className="w-full bg-argus-bg text-argus-text border border-argus-border rounded-lg p-3 font-mono text-[12px] focus:outline-none focus:border-argus-accent resize-y cursor-text select-text relative z-10"
          spellCheck={false}
          style={{ pointerEvents: 'auto', userSelect: 'text', WebkitUserSelect: 'text', color: '#e2e8f0' }}
        />
      )}
    </div>
  )
}

function AuthEditor({
  auth, onChange,
}: {
  auth: Authn
  onChange: (a: Authn) => void
}) {
  return (
    <div className="space-y-3 max-w-xl">
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-argus-muted uppercase tracking-wider">Type</span>
        <select
          value={auth.kind}
          onChange={e => onChange({ ...auth, kind: e.target.value as AuthKind })}
          className="bg-argus-bg border border-argus-border rounded-lg px-3 py-1.5 text-[12px] focus:outline-none focus:border-argus-accent"
        >
          <option value="none">No auth</option>
          <option value="apikey">API key (X-API-Key)</option>
          <option value="bearer">Bearer token</option>
        </select>
      </div>
      {auth.kind === 'apikey' && (
        <div>
          <label className="block text-[11px] text-argus-muted mb-1 uppercase tracking-wider">X-API-Key</label>
          <input
            value={auth.apiKey}
            onChange={e => onChange({ ...auth, apiKey: e.target.value })}
            placeholder="ak_live_..."
            className="w-full bg-argus-bg text-argus-text border border-argus-border rounded-lg px-3 py-2 font-mono text-[12px] focus:outline-none focus:border-argus-accent relative z-10"
            style={{ pointerEvents: 'auto', userSelect: 'text' }}
          />
          <p className="text-[11px] text-argus-muted mt-1">
            Sent as the <code className="text-argus-text-secondary">X-API-Key</code> header.
          </p>
        </div>
      )}
      {auth.kind === 'bearer' && (
        <div>
          <label className="block text-[11px] text-argus-muted mb-1 uppercase tracking-wider">Token</label>
          <input
            value={auth.bearer}
            onChange={e => onChange({ ...auth, bearer: e.target.value })}
            placeholder="eyJhbGciOi..."
            className="w-full bg-argus-bg text-argus-text border border-argus-border rounded-lg px-3 py-2 font-mono text-[12px] focus:outline-none focus:border-argus-accent relative z-10"
            style={{ pointerEvents: 'auto', userSelect: 'text' }}
          />
          <p className="text-[11px] text-argus-muted mt-1">
            Sent as <code className="text-argus-text-secondary">Authorization: Bearer &lt;token&gt;</code>.
          </p>
        </div>
      )}
      {auth.kind === 'none' && (
        <p className="text-[12px] text-argus-muted">
          No credential will be added. Gateway routes that need auth will return <code>401</code>.
        </p>
      )}
    </div>
  )
}
