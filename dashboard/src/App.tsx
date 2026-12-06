import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import RoutesPage from './pages/Routes'
import Consumers from './pages/Consumers'
import Plans from './pages/Plans'
import AuditLog from './pages/AuditLog'
import CircuitBreakers from './pages/CircuitBreakers'
import Abuse from './pages/Abuse'
import RequestTester from './pages/RequestTester'
import ApiPlayground from './pages/ApiPlayground'
import ServiceDeployer from './pages/ServiceDeployer'
import RateLimitLab from './pages/RateLimitLab'

/**
 * Shown briefly while the demo auto-sign-in runs. If it fails, the console warns and the
 * provider retries silently — the user still sees this placeholder instead of a login form.
 */
function AuthLoading() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        color: 'var(--color-text-secondary, #94a3b8)',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      Connecting to Argus Admin API…
    </div>
  )
}

export default function App() {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return <AuthLoading />
  }

  return (
    <Routes>
      {/* /login kept as a redirect for any old bookmarks. */}
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/consumers" element={<Consumers />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/audit" element={<AuditLog />} />
        <Route path="/circuit-breakers" element={<CircuitBreakers />} />
        <Route path="/abuse" element={<Abuse />} />
        <Route path="/request-tester" element={<RequestTester />} />
        <Route path="/api-playground" element={<ApiPlayground />} />
        <Route path="/deploy" element={<ServiceDeployer />} />
        <Route path="/rate-limit-lab" element={<RateLimitLab />} />
      </Route>
    </Routes>
  )
}
