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
      <div className="px-4 py-5 flex items-center gap-3 border-b border-argus-border">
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
      <nav className="flex-1 overflow-y-auto py-4 space-y-1">
        {navItems.map(section => (
          <div key={section.label} className="mb-2">
            <div className="px-4 py-1.5 text-[10px] font-semibold text-argus-muted tracking-[0.12em]">
              {section.label}
            </div>
            {section.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2.5 pl-5 pr-3 py-[9px] mx-2 rounded-lg text-[13px] transition-all duration-150 ${
                    isActive
                      ? 'bg-argus-accent-soft text-white font-medium shadow-sm shadow-argus-accent/10'
                      : 'text-argus-text-secondary hover:bg-argus-card/60 hover:text-argus-text'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`absolute left-1 top-2 bottom-2 w-[3px] rounded-full transition-all duration-200 ${
                        isActive ? 'bg-argus-accent opacity-100' : 'opacity-0 group-hover:opacity-30 group-hover:bg-argus-accent'
                      }`}
                    />
                    <item.icon
                      size={16}
                      className={`transition-colors duration-150 ${isActive ? 'text-argus-accent' : 'text-argus-muted group-hover:text-argus-text-secondary'}`}
                    />
                    {item.text}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-argus-border space-y-2">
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
        <div className="px-2 text-[10px] text-argus-muted/60">
          v0.1.0 · SE423/SE431
        </div>
      </div>
    </aside>
  )
}
