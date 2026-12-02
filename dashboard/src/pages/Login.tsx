import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Shield } from 'lucide-react'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(username, password)
      navigate('/')
    } catch {
      setError('Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-argus-bg flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-full bg-argus-accent/20 flex items-center justify-center mx-auto mb-4">
            <Shield className="text-argus-accent" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-argus-text">Argus</h1>
          <p className="text-sm text-argus-muted mt-1">Admin Console</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-argus-surface border border-argus-border rounded-lg p-6 space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded px-3 py-2">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs text-argus-muted mb-1.5">Username</label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs text-argus-muted mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-argus-bg border border-argus-border rounded px-3 py-2 text-sm text-argus-text focus:outline-none focus:border-argus-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !username || !password}
            className="w-full bg-argus-accent hover:bg-argus-accent-hover text-white rounded py-2 text-sm font-medium transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-xs text-argus-muted mt-4">
          Distributed API Gateway
        </p>
      </div>
    </div>
  )
}
