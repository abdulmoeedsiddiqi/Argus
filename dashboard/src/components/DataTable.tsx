import type { ReactNode } from 'react'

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
      <div className="bg-argus-card border border-argus-border rounded-lg p-8 text-center text-argus-muted">
        Loading...
      </div>
    )
  }

  return (
    <div className="bg-argus-card border border-argus-border rounded-lg overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-argus-border">
            {columns.map(col => (
              <th
                key={col.key}
                className={`px-4 py-3 text-left text-xs font-medium text-argus-muted uppercase tracking-wider ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-argus-border">
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-argus-muted text-sm">
                {emptyMessage || 'No data'}
              </td>
            </tr>
          ) : (
            data.map((item, i) => (
              <tr key={i} className="hover:bg-argus-bg/50 transition-colors">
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
