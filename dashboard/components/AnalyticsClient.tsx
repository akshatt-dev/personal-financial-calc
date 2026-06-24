'use client'

import { useState, useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Line,
  ReferenceLine,
  Cell,
} from 'recharts'
import { DashboardData } from '@/lib/types'
import { formatCurrency, formatDateShort, getMonthLabel, getMonthLabelLong, getTopVendors, CATEGORY_COLORS, CHART_COLORS } from '@/lib/data'

const TABS = ['By Day', 'By Week', 'By Month', 'By Category', 'By Vendor'] as const
type Tab = (typeof TABS)[number]

interface TooltipProps {
  active?: boolean
  payload?: Array<{ value: number; name: string; color: string }>
  label?: string
}

function CurrencyTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3 py-2 text-sm">
      <p className="font-medium text-slate-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-slate-600" style={{ color: p.color }}>
          {p.name}: <span className="font-semibold text-slate-800">{formatCurrency(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 rounded-lg px-4 py-3 text-center">
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="font-bold text-slate-900">{value}</div>
    </div>
  )
}

export default function AnalyticsClient({ data }: { data: DashboardData }) {
  const [activeTab, setActiveTab] = useState<Tab>('By Day')

  // For By Day tab
  const months = useMemo(
    () => Array.from(new Set(data.daily.map((d) => d.day.slice(0, 7)))).sort(),
    [data.daily]
  )
  const [selectedMonth, setSelectedMonth] = useState(months[months.length - 1] ?? '')

  // For By Vendor sort
  const [vendorSort, setVendorSort] = useState<'total' | 'count'>('total')

  const dayData = useMemo(
    () =>
      data.daily
        .filter((d) => d.day.startsWith(selectedMonth))
        .map((d) => ({
          day: formatDateShort(d.day),
          Spend: d.operatingSpend,
          txns: d.txns,
          vsTarget: d.vsTarget,
        })),
    [data.daily, selectedMonth]
  )

  const dayStats = useMemo(() => {
    if (!dayData.length) return null
    const spends = dayData.map((d) => d.Spend)
    const avg = spends.reduce((s, v) => s + v, 0) / spends.length
    const max = Math.max(...spends)
    const min = Math.min(...spends)
    const overTarget = dayData.filter((d) => d.Spend > 600).length
    return { avg, max, min, overTarget }
  }, [dayData])

  const topVendors = useMemo(
    () => getTopVendors(data.transactions, 20),
    [data.transactions]
  )
  const sortedVendors = useMemo(
    () => [...topVendors].sort((a, b) => (vendorSort === 'total' ? b.total - a.total : b.count - a.count)),
    [topVendors, vendorSort]
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
        <p className="text-sm text-slate-500">Detailed spend breakdowns</p>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 w-fit shadow-sm">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`tab-btn ${activeTab === tab ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* By Day */}
      {activeTab === 'By Day' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-700">Daily Spend</h2>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    {getMonthLabelLong(m)}
                  </option>
                ))}
              </select>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={dayData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `₹${v}`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CurrencyTooltip />} />
                <ReferenceLine y={550} stroke="#22c55e" strokeDasharray="4 4" label={{ value: '₹550', position: 'right', fontSize: 10, fill: '#22c55e' }} />
                <ReferenceLine y={600} stroke="#f97316" strokeDasharray="4 4" label={{ value: '₹600', position: 'right', fontSize: 10, fill: '#f97316' }} />
                <Bar dataKey="Spend" radius={[4, 4, 0, 0]}>
                  {dayData.map((entry, index) => (
                    <Cell
                      key={index}
                      fill={entry.Spend > 600 ? '#ef4444' : entry.Spend < 550 ? '#22c55e' : '#0ea5e9'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {dayStats && (
            <div className="grid grid-cols-4 gap-3">
              <StatBox label="Daily Avg" value={formatCurrency(dayStats.avg)} />
              <StatBox label="Highest Day" value={formatCurrency(dayStats.max)} />
              <StatBox label="Lowest Day" value={formatCurrency(dayStats.min)} />
              <StatBox label="Days Over ₹600" value={String(dayStats.overTarget)} />
            </div>
          )}
        </div>
      )}

      {/* By Week */}
      {activeTab === 'By Week' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-4">Weekly Spend + Daily Avg</h2>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={data.weekly} margin={{ top: 5, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="isoWeek" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CurrencyTooltip />} />
                <Bar dataKey="operatingSpend" name="Weekly Spend" fill="#0ea5e9" radius={[4, 4, 0, 0]} opacity={0.8} />
                <Line type="monotone" dataKey="dailyAvg" name="Daily Avg" stroke="#f97316" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Week</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Spend</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Txns</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Days</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Daily Avg</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Top Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...data.weekly].reverse().map((w) => (
                  <tr key={w.isoWeek} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-600">{w.isoWeek}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-800">{formatCurrency(w.operatingSpend)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{w.txns}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{w.days}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={w.dailyAvg > 600 ? 'text-red-600 font-semibold' : w.dailyAvg < 550 ? 'text-green-600' : 'text-amber-600'}>
                        {formatCurrency(w.dailyAvg)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs bg-slate-100 text-slate-600 rounded px-2 py-0.5">{w.topCategory}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Month */}
      {activeTab === 'By Month' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-4">Monthly Spend vs Net Cash Flow</h2>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={data.monthly.map(m => ({ ...m, month: getMonthLabel(m.month) }))} margin={{ top: 5, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CurrencyTooltip />} />
                <Bar dataKey="operatingSpend" name="Spend" fill="#ef4444" radius={[4, 4, 0, 0]} opacity={0.8} />
                <Line type="monotone" dataKey="income" name="Income" stroke="#22c55e" strokeWidth={2} dot={{ r: 4, fill: '#22c55e' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Month</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Spend</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Txns</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Income</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Net Cash Flow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...data.monthly].reverse().map((m) => (
                  <tr key={m.month} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-800">{getMonthLabelLong(m.month)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-red-600">{formatCurrency(m.operatingSpend)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{m.txns}</td>
                    <td className="px-4 py-2.5 text-right text-green-600">{formatCurrency(m.income)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={m.netCashFlow >= 0 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>
                        {m.netCashFlow >= 0 ? '+' : ''}{formatCurrency(m.netCashFlow)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Category */}
      {activeTab === 'By Category' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-4">Spend by Category (All Time)</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={data.categories}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="total" radius={[0, 4, 4, 0]}>
                  {data.categories.map((entry, index) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[entry.category] ?? CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600 sticky left-0 bg-slate-50">Category</th>
                  {data.categories[0] &&
                    Object.keys(data.categories[0].months).map((m) => (
                      <th key={m} className="text-right px-3 py-3 font-medium text-slate-600 whitespace-nowrap">
                        {getMonthLabel(m)}
                      </th>
                    ))}
                  <th className="text-right px-4 py-3 font-medium text-slate-800">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.categories.map((cat) => (
                  <tr key={cat.category} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-700 sticky left-0 bg-white">{cat.category}</td>
                    {Object.values(cat.months).map((v, i) => (
                      <td key={i} className="px-3 py-2.5 text-right text-slate-600">
                        {v > 0 ? formatCurrency(v) : <span className="text-slate-300">—</span>}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right font-bold text-slate-900">{formatCurrency(cat.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Vendor */}
      {activeTab === 'By Vendor' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <h2 className="text-sm font-semibold text-slate-700 mb-4">Top 10 Vendors by Spend</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={sortedVendors.slice(0, 10)}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="merchant" width={100} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="total" name="Spend" radius={[0, 4, 4, 0]}>
                  {sortedVendors.slice(0, 10).map((entry, index) => (
                    <Cell
                      key={entry.merchant}
                      fill={CATEGORY_COLORS[entry.category] ?? CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h3 className="text-sm font-medium text-slate-700">Top 20 Vendors</h3>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Sort by:</span>
                <button
                  onClick={() => setVendorSort('total')}
                  className={`px-2.5 py-1 rounded-full transition-colors ${vendorSort === 'total' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  Amount
                </button>
                <button
                  onClick={() => setVendorSort('count')}
                  className={`px-2.5 py-1 rounded-full transition-colors ${vendorSort === 'count' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  Frequency
                </button>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">#</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Merchant</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Category</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Total</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Txns</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Avg/Txn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedVendors.map((v, i) => (
                  <tr key={v.merchant} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-400 font-mono">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{v.merchant}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs bg-slate-100 text-slate-600 rounded px-2 py-0.5">{v.category}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-red-600">{formatCurrency(v.total)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{v.count}</td>
                    <td className="px-4 py-2.5 text-right text-slate-500">{formatCurrency(v.total / v.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
