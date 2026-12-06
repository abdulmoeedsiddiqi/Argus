import type { ReactNode } from 'react'
import { Loader2, Inbox } from 'lucide-react'

interface Column<T> {
  key: string
  header: string
  render: (item: T) => ReactNode
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  loading?: boolean
  emptyMessage?: string
}

export default function DataTable<T>({ columns, data, loading, emptyMessage }: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="bg-argus-card border border-argus-border rounded-xl p-8 text-center text-argus-muted flex items-center justify-center gap-2">
        <Loader2 className="animate-spin" size={16} /> Loading...
      </div>
    )
  }

  return (
    <div className="bg-argus-card border border-argus-border rounded-xl overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-argus-border bg-argus-bg/30">
            {columns.map(col => (
              <th
                key={col.key}
                className={`px-4 py-3 text-left text-[11px] font-semibold text-argus-muted uppercase tracking-wider ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-argus-border/60">
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center">
                <div className="flex flex-col items-center gap-2 text-argus-muted">
                  <Inbox size={28} className="text-argus-border" />
                  <span className="text-sm">{emptyMessage || 'No data'}</span>
                </div>
              </td>
            </tr>
          ) : (
            data.map((item, i) => (
              <tr key={i} className="hover:bg-argus-bg/40 transition-colors duration-150">
                {columns.map(col => (
                  <td key={col.key} className={`px-4 py-3 text-sm ${col.className || ''}`}>
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
