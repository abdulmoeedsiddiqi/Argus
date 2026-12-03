import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import RoutesPage from './pages/Routes'
import Consumers from './pages/Consumers'
import Plans from './pages/Plans'
import AuditLog from './pages/AuditLog'
import CircuitBreakers from './pages/CircuitBreakers'
import Abuse from './pages/Abuse'
import RequestTester from './pages/RequestTester'
import ServiceDeployer from './pages/ServiceDeployer'
import RateLimitLab from './pages/RateLimitLab'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/consumers" element={<Consumers />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/audit" element={<AuditLog />} />
        <Route path="/circuit-breakers" element={<CircuitBreakers />} />
        <Route path="/abuse" element={<Abuse />} />
        <Route path="/request-tester" element={<RequestTester />} />
        <Route path="/deploy" element={<ServiceDeployer />} />
        <Route path="/rate-limit-lab" element={<RateLimitLab />} />
      </Route>
    </Routes>
  )
}
