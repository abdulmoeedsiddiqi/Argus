import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Route, Users, Layers,
  FileText, Shield, Activity, Zap, Upload, Gauge, ShieldCheck, FlaskConical,
} from 'lucide-react'

const navItems = [
  { label: 'OVERVIEW', items: [
    { to: '/', icon: LayoutDashboard, text: 'Cluster overview' },
    { to: '/request-tester', icon: Zap, text: 'Request tester' },
    { to: '/api-playground', icon: FlaskConical, text: 'API playground' },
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
  return (
    <aside
      className="w-60 bg-argus-surface/95 backdrop-blur-sm border-r border-argus-border flex flex-col h-screen fixed left-0 top-0 z-10"
      style={{
        backgroundImage: 'linear-gradient(180deg, rgba(79,140,255,0.04), rgba(79,140,255,0) 240px)',
      }}
    >
      {/* Brand */}
      <div className="px-4 py-4 flex items-center gap-3 border-b border-argus-border">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-accent-glow"
          style={{ background: 'linear-gradient(135deg, #4f8cff 0%, #7c5cff 100%)' }}
        >
          <ShieldCheck size={18} strokeWidth={2.5} />
        </div>
        <div>
          <div className="font-semibold text-sm tracking-tight">Argus</div>
          <div className="text-[11px] text-argus-muted">Admin Console</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3">
        {navItems.map(section => (
          <div key={section.label} className="mb-3">
            <div className="px-4 py-1.5 text-[10px] font-semibold text-argus-muted tracking-[0.12em]">
              {section.label}
            </div>
            {section.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2.5 pl-5 pr-3 py-2 mx-2 rounded-lg text-sm transition-all ${
                    isActive
                      ? 'bg-argus-accent-soft text-white font-medium'
                      : 'text-argus-text-secondary hover:bg-argus-card hover:text-argus-text'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Left indicator bar — visible only when active */}
                    <span
                      className={`absolute left-1 top-1.5 bottom-1.5 w-[3px] rounded-full transition-all ${
                        isActive ? 'bg-argus-accent opacity-100' : 'opacity-0'
                      }`}
                    />
                    <item.icon
                      size={16}
                      className={isActive ? 'text-argus-accent' : 'text-argus-muted group-hover:text-argus-text'}
                    />
                    {item.text}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer status */}
      <div className="p-3 border-t border-argus-border">
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-argus-text-secondary">
          <span className="relative flex w-2 h-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-argus-success opacity-60 animate-pulse-dot" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-argus-success" />
          </span>
          Cluster healthy
          <span className="ml-auto bg-argus-card border border-argus-border px-1.5 py-0.5 rounded text-[10px] num">
            3 / 3
          </span>
        </div>
      </div>
    </aside>
  )
}
