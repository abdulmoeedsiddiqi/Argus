import { useState, useEffect, useCallback } from 'react'
import { Upload, Package, CheckCircle, AlertCircle, Loader2, Trash2 } from 'lucide-react'

interface DeployedService {
  name: string
  path: string
  hasDockerfile: boolean
  files: string[]
}

interface DeployResult {
  success: boolean
  service: string
  image: string
  container: string
  gatewayUrl: string
  message: string
  error?: string
  details?: string
}

export default function ServiceDeployer() {
  const [services, setServices] = useState<DeployedService[]>([])
  const [serviceName, setServiceName] = useState('')
  const [routePath, setRoutePath] = useState('')
  const [port, setPort] = useState('8081')
  const [file, setFile] = useState<File | null>(null)
  const [deploying, setDeploying] = useState(false)
  const [result, setResult] = useState<DeployResult | null>(null)
  const [error, setError] = useState('')
  const [step, setStep] = useState(0)
  const [logs, setLogs] = useState<string[]>([])

  const loadServices = useCallback(async () => {
    try {
      const res = await fetch('/deployer/services')
      if (res.ok) setServices(await res.json())
    } catch {}
  }, [])

  useEffect(() => { loadServices() }, [loadServices])

  function handleNameChange(name: string) {
    setServiceName(name)
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (clean) setRoutePath(`/api/${clean}`)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const f = e.dataTransfer.files[0]
    if (f && f.name.endsWith('.zip')) setFile(f)
  }

  async function handleDeploy(e: React.FormEvent) {
    e.preventDefault()
    if (!file || !serviceName || !routePath) return

    setDeploying(true)
    setResult(null)
    setError('')
    setLogs([])
    setStep(1)

    const addLog = (msg: string) => setLogs(prev => [...prev, msg])

    addLog('Uploading ZIP file...')
    setStep(2)

    const formData = new FormData()
    formData.append('zipfile', file)
    formData.append('serviceName', serviceName)
    formData.append('routePath', routePath)
    formData.append('port', port)

    try {
      addLog('Extracting and building...')
      setStep(3)

      const res = await fetch('/deployer/deploy', { method: 'POST', body: formData })
      const data: DeployResult = await res.json()

      if (data.success) {
        setStep(5)
        addLog(`Image built: ${data.image}`)
        addLog(`Container started: ${data.container}`)
        addLog(`Route registered at ${data.gatewayUrl}`)
        setResult(data)
        loadServices()
        setServiceName('')
        setRoutePath('')
        setFile(null)
      } else {
        setError(data.error || 'Deployment failed')
        if (data.details) addLog(data.details)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Deploy failed')
    }

    setDeploying(false)
  }

  const steps = ['Upload', 'Extract', 'Build', 'Start', 'Register']

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Service Deployer</h1>
        <p className="text-argus-muted text-sm mt-1">
          Upload a ZIP file to deploy a new backend service to the gateway
        </p>
      </div>

      {/* Steps indicator */}
      <div className="flex gap-2 flex-wrap">
        {steps.map((s, i) => (
          <div
            key={s}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border ${
              step > i + 1
                ? 'border-argus-success text-argus-success'
                : step === i + 1
                ? 'border-argus-accent text-argus-accent'
                : 'border-argus-border text-argus-muted'
            }`}
          >
            <div className={`w-1.5 h-1.5 rounded-full ${
              step > i + 1 ? 'bg-argus-success' : step === i + 1 ? 'bg-argus-accent' : 'bg-argus-border'
            }`} />
            {s}
          </div>
        ))}
      </div>

      {/* Deploy form */}
      <div className="bg-argus-surface border border-argus-border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Deploy a New Service</h2>
        <form onSubmit={handleDeploy} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-argus-text-secondary mb-1.5">
                Service Name
              </label>
              <input
                type="text"
                value={serviceName}
                onChange={e => handleNameChange(e.target.value)}
                placeholder="e.g. payment"
                required
                className="w-full px-3 py-2 bg-argus-bg border border-argus-border rounded-md text-sm text-argus-text focus:border-argus-accent focus:outline-none"
              />
              <p className="text-[11px] text-argus-muted mt-1">Letters, numbers, hyphens</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-argus-text-secondary mb-1.5">
                Gateway Route Path
              </label>
              <input
                type="text"
                value={routePath}
                onChange={e => setRoutePath(e.target.value)}
                placeholder="/api/payment"
                required
                className="w-full px-3 py-2 bg-argus-bg border border-argus-border rounded-md text-sm text-argus-text focus:border-argus-accent focus:outline-none"
              />
              <p className="text-[11px] text-argus-muted mt-1">URL path for clients</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-argus-text-secondary mb-1.5">
                Service Port
              </label>
              <input
                type="text"
                value={port}
                onChange={e => setPort(e.target.value)}
                placeholder="8081"
                className="w-full px-3 py-2 bg-argus-bg border border-argus-border rounded-md text-sm text-argus-text focus:border-argus-accent focus:outline-none"
              />
              <p className="text-[11px] text-argus-muted mt-1">Container port</p>
            </div>
          </div>

          {/* ZIP upload area */}
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => document.getElementById('zipInput')?.click()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              file
                ? 'border-argus-success bg-argus-success/5'
                : 'border-argus-border hover:border-argus-accent hover:bg-argus-accent/5'
            }`}
          >
            <input
              id="zipInput"
              type="file"
              accept=".zip"
              className="hidden"
              onChange={e => { if (e.target.files?.[0]) setFile(e.target.files[0]) }}
            />
            {file ? (
              <>
                <Package className="mx-auto mb-2 text-argus-success" size={36} />
                <p className="text-argus-success font-medium">{file.name}</p>
                <p className="text-xs text-argus-muted mt-1">{(file.size / 1024).toFixed(1)} KB</p>
              </>
            ) : (
              <>
                <Upload className="mx-auto mb-2 text-argus-muted" size={36} />
                <p className="text-argus-muted">Click or drag & drop your ZIP file here</p>
                <p className="text-xs text-argus-muted mt-1">
                  Supports: Node.js, Python, Java, Go — or include your own Dockerfile
                </p>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={deploying || !file || !serviceName || !routePath}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-argus-accent text-white rounded-md font-medium hover:bg-argus-accent/90 disabled:bg-argus-border disabled:cursor-not-allowed transition-colors"
          >
            {deploying ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Deploying...
              </>
            ) : (
              <>
                <Upload size={18} />
                Deploy Service
              </>
            )}
          </button>
        </form>

        {/* Logs */}
        {logs.length > 0 && (
          <div className="mt-4 bg-argus-bg rounded-md p-4 font-mono text-xs space-y-1 max-h-40 overflow-y-auto">
            {logs.map((log, i) => (
              <div key={i} className={result ? 'text-argus-success' : error ? 'text-argus-danger' : 'text-argus-accent'}>
                {log}
              </div>
            ))}
          </div>
        )}

        {/* Success result */}
        {result && (
          <div className="mt-4 bg-argus-success/10 border border-argus-success rounded-lg p-4">
            <div className="flex items-center gap-2 text-argus-success font-medium mb-2">
              <CheckCircle size={18} />
              Service Deployed Successfully!
            </div>
            <p className="text-sm text-argus-text-secondary mb-2">
              Your service is now accessible through the gateway:
            </p>
            <div className="bg-argus-bg rounded-md px-4 py-3 font-mono text-sm flex items-center justify-between">
              <span className="text-argus-accent">{result.gatewayUrl}</span>
              <button
                onClick={() => navigator.clipboard.writeText(result.gatewayUrl)}
                className="text-xs bg-argus-card px-2 py-1 rounded text-argus-muted hover:text-argus-text"
              >
                Copy
              </button>
            </div>
            <p className="text-xs text-argus-muted mt-2">
              Test: <code className="bg-argus-bg px-1.5 py-0.5 rounded">
                curl -H "X-API-Key: YOUR_KEY" {result.gatewayUrl}
              </code>
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 bg-argus-danger/10 border border-argus-danger rounded-lg p-4">
            <div className="flex items-center gap-2 text-argus-danger font-medium">
              <AlertCircle size={18} />
              {error}
            </div>
          </div>
        )}
      </div>

      {/* Deployed services list */}
      <div className="bg-argus-surface border border-argus-border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Deployed Services</h2>
        {services.length === 0 ? (
          <p className="text-argus-muted text-sm text-center py-8">No services deployed yet</p>
        ) : (
          <div className="space-y-3">
            {services.map(s => (
              <div key={s.name} className="flex items-center justify-between bg-argus-bg border border-argus-border rounded-md px-4 py-3">
                <div>
                  <div className="font-medium text-sm">{s.name}</div>
                  <div className="text-xs text-argus-accent font-mono mt-0.5">
                    http://localhost:8080{s.path}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-xs text-argus-muted">
                    {s.files.length} files
                  </div>
                  <span className="px-2 py-0.5 bg-argus-success/15 text-argus-success rounded-full text-xs">
                    Running
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
