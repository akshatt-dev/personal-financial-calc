'use client'

import { useState, useEffect } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar,
} from 'recharts'
import { DashboardData, OverridesMap } from '@/lib/types'
import { getOverrides } from '@/lib/overrides'
import { formatCurrency, getMonthLabel, computeKpis, getTopVendors, CATEGORY_COLORS, CHART_COLORS } from '@/lib/data'
import { TrendingDown, TrendingUp, Clock, CreditCard, Wallet, RefreshCcw } from 'lucide-react'

interface KpiCardProps {
  label: string
  value: string
  sub?: string
  colorClass: string
  icon: React.ReactNode
}

function KpiCard({ label, value, sub, colorClass, icon }: KpiCardProps) {
  return (
    <div className={`kpi-card border-t-4 ${colorClass}`}>
      <div className="flex items-start justify-between mb-2">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</span>
        <span className="text-slate-400">{icon}</span>
      </div>
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  )
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; name: string }>
  label?: string
}

function CurrencyTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3 py-2 text-sm">
      <p className="font-medium text-slate-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-slate-600">
          {p.name}: <span className="font-semibold">{formatCurrency(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

export default function DashboardClient({ data }: { data: DashboardData }) {
  const [overrides, setOverrides] = useState<OverridesMap>({})

  useEffect(() => {
    setOverrides(getOverrides())
  }, [])

  const kpis = computeKpis(data, overrides)

  const monthlyChartData = data.monthly.map((m) => ({
    month: getMonthLabel(m.month),
    Spend: m.operatingSpend,
    Income: m.income,
  }))

  // Category totals for current period
  const catChartData = data.categories
    .filter((c) => !['Investments', 'Transfers', 'Income', 'UPI Lite'].includes(c.category))
    .map((c) => ({
      name: c.category,
      value: c.total,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  const topVendors = getTopVendors(data.transactions, 8)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Last updated: {data.meta.lastUpdated}</p>
        </div>
        <div className="text-sm text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
          {data.meta.totalTxns} transactions
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard
          label="Total Burn"
          value={formatCurrency(kpis.adjustedBurn)}
          sub={kpis.adjustedBurn !== kpis.totalBurn ? `Adj. from ${formatCurrency(kpis.totalBurn)}` : `${kpis.burnDays} days tracked`}
          colorClass="border-red-500"
          icon={<TrendingDown size={16} />}
        />
        <KpiCard
          label="Daily Avg"
          value={formatCurrency(kpis.dailyAvg)}
          sub="vs ₹550–600 target"
          colorClass={kpis.dailyAvg > 600 ? 'border-red-400' : kpis.dailyAvg < 550 ? 'border-green-400' : 'border-amber-400'}
          icon={<CreditCard size={16} />}
        />
        <KpiCard
          label="Weekly Avg"
          value={formatCurrency(kpis.weeklyAvg)}
          sub="last 4 weeks"
          colorClass="border-sky-500"
          icon={<Wallet size={16} />}
        />
        <KpiCard
          label="Pending Refunds"
          value={formatCurrency(kpis.pendingRefunds)}
          sub="marked for reimbursement"
          colorClass="border-amber-400"
          icon={<RefreshCcw size={16} />}
        />
        <KpiCard
          label="Total Credits"
          value={formatCurrency(kpis.totalCredits)}
          sub="all income received"
          colorClass="border-green-500"
          icon={<TrendingUp size={16} />}
        />
        <KpiCard
          label="Total Debits"
          value={formatCurrency(kpis.totalDebits)}
          sub="all outflows"
          colorClass="border-rose-400"
          icon={<Clock size={16} />}
        />
      </div>

      {/* Monthly Trend */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-4">Monthly Spend Trend</h2>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={monthlyChartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <Tooltip content={<CurrencyTooltip />} />
            <Area type="monotone" dataKey="Spend" stroke="#ef4444" strokeWidth={2} fill="url(#spendGrad)" />
            {data.monthly.some((m) => m.income > 0) && (
              <Area type="monotone" dataKey="Income" stroke="#22c55e" strokeWidth={2} fill="url(#incomeGrad)" />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Category + Vendors row */}
      <div className="grid grid-cols-5 gap-5">
        {/* Category Donut */}
        <div className="col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Spend by Category</h2>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={catChartData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={2}
                dataKey="value"
              >
                {catChartData.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={CATEGORY_COLORS[entry.name] ?? CHART_COLORS[index % CHART_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
              <Legend
                formatter={(value) => <span className="text-xs text-slate-600">{value}</span>}
                iconSize={8}
                iconType="circle"
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Top Vendors */}
        <div className="col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Top Vendors</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={topVendors}
              layout="vertical"
              margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="merchant"
                width={90}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
              <Bar dataKey="total" radius={[0, 4, 4, 0]}>
                {topVendors.map((entry, index) => (
                  <Cell
                    key={entry.merchant}
                    fill={CATEGORY_COLORS[entry.category] ?? CHART_COLORS[index % CHART_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
