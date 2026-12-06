import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  const location = useLocation()

  return (
    <div className="min-h-screen bg-argus-bg bg-page-gradient">
      <Sidebar />
      <main className="ml-60 px-8 py-8 min-h-screen max-w-[1600px]">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
