import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Route, Users, Key, Layers, Server,
  FileText, Shield, Activity, LogOut, Zap, Upload, Gauge
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { label: 'OVERVIEW', items: [
    { to: '/', icon: LayoutDashboard, text: 'Cluster overview' },
    { to: '/request-tester', icon: Zap, text: 'Request tester' },
    { to: '/rate-limit-lab', icon: Gauge, text: 'Live rate limiting' },
  ]},
  { label: 'GATEWAY', items: [
    { to: '/routes', icon: Route, text: 'Routes & upstreams' },
    { to: '/consumers', icon: Users, text: 'Consumers & keys' },
    { to: '/plans', icon: Layers, text: 'Rate limits & quotas' },
    { to: '/deploy', icon: Upload, text: 'Deploy service' },
  ]},
  { label: 'MONITORING', items: [
    { to: '/circuit-breakers', icon: Activity, text: 'Circuit breakers' },
    { to: '/audit', icon: FileText, text: 'Audit log' },
  ]},
  { label: 'SECURITY', items: [
    { to: '/abuse', icon: Shield, text: 'Abuse & blocks' },
  ]},
]

export default function Sidebar() {
  const { logout } = useAuth()

  return (
    <aside className="w-60 bg-argus-surface border-r border-argus-border flex flex-col h-screen fixed left-0 top-0">
      <div className="p-4 flex items-center gap-3 border-b border-argus-border">
        <div className="w-9 h-9 rounded-full bg-argus-accent flex items-center justify-center font-bold text-white">
          A
        </div>
        <div>
          <div className="font-semibold text-sm">Argus</div>
          <div className="text-xs text-argus-muted">Admin Console</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {navItems.map(section => (
          <div key={section.label} className="mb-2">
            <div className="px-4 py-2 text-[10px] font-semibold text-argus-muted tracking-wider">
              {section.label}
            </div>
            {section.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-4 py-2 mx-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-argus-accent text-white'
                      : 'text-argus-text-secondary hover:bg-argus-card hover:text-argus-text'
                  }`
                }
              >
                <item.icon size={16} />
                {item.text}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-argus-border">
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-argus-muted">
          <div className="w-2 h-2 rounded-full bg-argus-success" />
          Cluster healthy
          <span className="ml-auto bg-argus-card px-1.5 py-0.5 rounded text-[10px]">3 / 3</span>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-2 w-full px-2 py-1.5 mt-1 text-xs text-argus-muted hover:text-argus-danger rounded transition-colors"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
