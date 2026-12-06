import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  return (
    <div className="min-h-screen bg-argus-bg bg-page-gradient">
      <Sidebar />
      <main className="ml-60 px-8 py-7 min-h-screen max-w-[1600px]">
        <Outlet />
      </main>
    </div>
  )
}
