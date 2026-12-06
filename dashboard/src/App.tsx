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

function AuthLoading() {
  return (
    <div className="flex flex-col items-center justify-center h-screen gap-4 bg-argus-bg bg-page-gradient">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center text-white animate-pulse"
        style={{ background: 'linear-gradient(135deg, #4f8cff 0%, #7c5cff 100%)' }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </svg>
      </div>
      <div className="text-center">
        <p className="text-sm text-argus-text font-medium">Connecting to Argus</p>
        <p className="text-xs text-argus-muted mt-1">Authenticating with Admin API...</p>
      </div>
      <div className="w-48 h-1 bg-argus-card rounded-full overflow-hidden mt-2">
        <div className="h-full bg-gradient-to-r from-argus-accent to-argus-violet rounded-full skeleton" style={{ width: '60%' }} />
      </div>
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
