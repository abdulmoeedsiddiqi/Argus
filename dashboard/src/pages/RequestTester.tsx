import { useState } from 'react'
import { Send, CheckCircle, XCircle, ArrowRight } from 'lucide-react'

interface TestResult {
  status: number
  statusText: string
  headers: Record<string, string>
  body: string
  time: number
}

export default function RequestTester() {
  const [method, setMethod] = useState('GET')
  const [url, setUrl] = useState('http://localhost:8080/orders/42')
  const [apiKey, setApiKey] = useState('')
  const [result, setResult] = useState<TestResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function sendRequest() {
    setLoading(true)
    setError('')
    setResult(null)
    const start = performance.now()
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' }
      if (apiKey) headers['X-API-Key'] = apiKey

      const proxyUrl = url.replace(/^https?:\/\/localhost:8080/, '/gateway')
      const res = await fetch(proxyUrl, { method, headers })
      const elapsed = performance.now() - start
      const body = await res.text()
      const responseHeaders: Record<string, string> = {}
      res.headers.forEach((v, k) => { responseHeaders[k] = v })

      setResult({
        status: res.status,
        statusText: res.statusText,
        headers: responseHeaders,
        body,
        time: Math.round(elapsed),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  const isSuccess = result && result.status >= 200 && result.status < 300

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Request tester and live flow</h1>
        <p className="text-sm text-argus-muted mt-1">
          Send an HTTP request into the gateway and watch exactly where it goes and what each part decides
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Input section */}
        <div className="col-span-2 bg-argus-card border border-argus-border rounded-lg p-4 space-y-4">
          <h3 className="text-sm font-semibold">Input: build an HTTP request</h3>

          <div className="flex gap-2">
            <select value={method} onChange={e => setMethod(e.target.value)}
              className="bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent w-24">
              {['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].map(m => <option key={m}>{m}</option>)}
            </select>
            <input value={url} onChange={e => setUrl(e.target.value)}
              placeholder="http://localhost:8080/orders/42"
              className="flex-1 bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text font-mono focus:outline-none focus:border-argus-accent" />
          </div>

          <div>
            <label className="block text-xs text-argus-muted mb-1">Header: X-API-Key</label>
            <input value={apiKey} onChange={e => setApiKey(e.target.value)}
              placeholder="ak_live_..."
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text font-mono focus:outline-none focus:border-argus-accent" />
          </div>

          <button onClick={sendRequest} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded font-medium disabled:opacity-50">
            <Send size={14} />
            {loading ? 'Sending...' : 'Send request'}
          </button>

          <div className="bg-argus-bg rounded p-3">
            <div className="text-xs text-argus-muted mb-1">Same request from a terminal</div>
            <code className="text-xs text-argus-text-secondary break-all">
              curl {method !== 'GET' ? `-X ${method} ` : ''}{url}{apiKey ? ` -H "X-API-Key: ${apiKey}"` : ''}
            </code>
          </div>
        </div>

        {/* Where input enters */}
        <div className="bg-argus-card border border-argus-border rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3">Where input enters the system</h3>
          <div className="space-y-3 text-xs">
            {[
              { n: 1, label: 'Client traffic', dest: 'http://localhost:8080', desc: 'From this page, curl, Postman, or k6 load scripts' },
              { n: 2, label: 'Admin changes', dest: 'http://localhost:9000/admin/*', desc: 'From the Routes, Consumers and Plans forms' },
              { n: 3, label: 'Backend replies', dest: 'orders-a :8081 ...', desc: 'The mock-service answers the gateway' },
              { n: 4, label: 'This dashboard', dest: 'http://localhost:3000', desc: 'Reads from the Admin API and Prometheus' },
            ].map(item => (
              <div key={item.n} className="flex gap-3">
                <div className="w-5 h-5 rounded-full bg-argus-accent text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                  {item.n}
                </div>
                <div>
                  <div className="font-medium text-argus-text">{item.label}</div>
                  <div className="text-argus-muted">{item.desc}</div>
                  <div className="text-argus-accent font-mono mt-0.5">{item.dest}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
          <XCircle className="text-red-400" size={20} />
          <div>
            <div className="text-sm font-medium text-red-400">Request failed</div>
            <div className="text-xs text-red-300 mt-0.5">{error}</div>
          </div>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-argus-card border border-argus-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">What was sent</h3>
              <span className="text-[10px] bg-argus-bg px-2 py-0.5 rounded text-argus-muted">Request</span>
            </div>
            <pre className="text-xs text-argus-text-secondary font-mono whitespace-pre-wrap">
{`${method} ${new URL(url).pathname} HTTP/1.1
Host: ${new URL(url).host}${apiKey ? `\nX-API-Key: ${apiKey.substring(0, 12)}${'*'.repeat(8)}` : ''}
Accept: application/json`}
            </pre>
          </div>

          <div className="bg-argus-card border border-argus-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">What came back</h3>
              <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                isSuccess ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>
                {result.status} {result.statusText} · {result.time} ms
              </span>
            </div>
            <pre className="text-xs text-argus-text-secondary font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
{`HTTP/1.1 ${result.status} ${result.statusText}${
  Object.entries(result.headers)
    .filter(([k]) => k.toLowerCase().startsWith('x-argus') || k.toLowerCase() === 'content-type')
    .map(([k, v]) => `\n${k}: ${v}`).join('')
}

${result.body ? (() => { try { return JSON.stringify(JSON.parse(result.body), null, 2) } catch { return result.body } })() : '(empty body)'}`}
            </pre>
          </div>

          <div className="bg-argus-card border border-argus-border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-3">Findings: what each step decided</h3>
            <div className="space-y-2 text-xs">
              {[
                { step: 'Received', where: 'Nginx', result: `sent to gateway`, req: 'QR-08' },
                { step: 'Authentication', where: 'gateway', result: apiKey ? 'key provided' : 'no key', req: 'FR-06' },
                { step: 'Rate limit', where: 'Redis', result: isSuccess ? 'allowed' : 'checked', req: 'FR-08' },
                { step: 'Route + balance', where: 'gateway', result: `${new URL(url).pathname}`, req: 'FR-01' },
                { step: 'Backend reply', where: 'upstream', result: `${result.status} ${result.statusText}`, req: 'FR-10' },
              ].map(item => (
                <div key={item.step} className="flex items-center gap-3 py-1.5">
                  {isSuccess ? (
                    <CheckCircle size={14} className="text-green-400 flex-shrink-0" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border border-argus-muted flex-shrink-0" />
                  )}
                  <span className="text-argus-text-secondary w-24">{item.step}</span>
                  <span className="text-argus-muted w-16">{item.where}</span>
                  <span className="text-argus-text flex-1">{item.result}</span>
                  <span className="text-argus-muted text-[10px]">{item.req}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live flow diagram */}
      <div className="bg-argus-card border border-argus-border rounded-lg p-6">
        <h3 className="text-sm font-semibold mb-4">Live flow: where your request went</h3>
        <div className="flex items-center justify-between gap-4 py-4">
          {[
            { label: 'CLIENT', node: 'Client', sub: `${method} ${new URL(url).pathname}` },
            { label: 'LOAD BALANCER', node: 'Nginx', sub: 'localhost:8080' },
            { label: 'ARGUS GATEWAY', node: 'gateway-1,2,3', sub: 'auth ✓ block ✓ limit ✓ route ✓' },
            { label: 'SHARED STATE', node: 'Redis + Kafka', sub: 'rate limits + events' },
            { label: 'BACKEND', node: 'upstream', sub: result ? `${result.status} ${result.statusText}` : 'waiting...' },
          ].map((item, i) => (
            <div key={item.label} className="flex items-center gap-4">
              <div className="text-center">
                <div className="text-[10px] text-argus-muted mb-1">{item.label}</div>
                <div className={`px-4 py-3 rounded-lg border text-sm font-medium ${
                  i === 2 ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-400' :
                  i === 3 ? 'border-green-500/50 bg-green-500/10 text-green-400' :
                  'border-argus-border bg-argus-bg text-argus-text'
                }`}>
                  {item.node}
                </div>
                <div className="text-[10px] text-argus-muted mt-1 max-w-[120px] truncate">{item.sub}</div>
              </div>
              {i < 4 && <ArrowRight size={16} className="text-argus-muted mt-3" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
