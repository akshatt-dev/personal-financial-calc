import fs from 'fs'
import path from 'path'
import { DashboardData } from '@/lib/types'
import TransactionsClient from '@/components/TransactionsClient'

function loadData(): DashboardData | null {
  try {
    const filePath = path.join(process.cwd(), 'data', 'dashboard_data.json')
    const raw = fs.readFileSync(filePath, 'utf-8')
    return JSON.parse(raw) as DashboardData
  } catch {
    return null
  }
}

export default function TransactionsPage() {
  const data = loadData()

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="text-5xl mb-4">📊</div>
        <h2 className="text-xl font-semibold text-slate-800 mb-2">No data yet</h2>
        <p className="text-slate-500 max-w-sm">
          Run the Python tracker to generate your dashboard data:
        </p>
        <code className="mt-3 px-4 py-2 bg-slate-900 text-green-400 rounded-lg text-sm">
          python .tools/export_to_json.py
        </code>
      </div>
    )
  }

  return <TransactionsClient data={data} />
}
