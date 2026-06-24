import { Transaction, DashboardData, OverridesMap } from './types'

export function formatCurrency(amount: number): string {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function getMonthLabel(monthStr: string): string {
  const [year, month] = monthStr.split('-')
  const d = new Date(parseInt(year), parseInt(month) - 1)
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

export function getMonthLabelLong(monthStr: string): string {
  const [year, month] = monthStr.split('-')
  const d = new Date(parseInt(year), parseInt(month) - 1)
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export interface KpiMetrics {
  totalBurn: number
  adjustedBurn: number
  dailyAvg: number
  weeklyAvg: number
  pendingRefunds: number
  totalCredits: number
  totalDebits: number
  burnDays: number
}

export function computeKpis(data: DashboardData, overrides: OverridesMap): KpiMetrics {
  const officialKeys = new Set(
    Object.entries(overrides)
      .filter(([, o]) => o.isOfficial)
      .map(([k]) => k)
  )

  const burnTxns = data.transactions.filter(
    (t) => t.includedInBurn === 'Y' && t.direction === 'Debit'
  )
  const totalBurn = burnTxns.reduce((s, t) => s + t.amount, 0)

  const adjustedBurnTxns = burnTxns.filter((t) => !officialKeys.has(t.txnKey))
  const adjustedBurn = adjustedBurnTxns.reduce((s, t) => s + t.amount, 0)

  const burnDays = new Set(adjustedBurnTxns.map((t) => t.date)).size
  const dailyAvg = burnDays > 0 ? adjustedBurn / burnDays : 0

  const last4Weeks = data.weekly.slice(-4)
  const weeklyAvg =
    last4Weeks.length > 0
      ? last4Weeks.reduce((s, w) => s + w.operatingSpend, 0) / last4Weeks.length
      : 0

  const pendingRefunds = Object.entries(overrides)
    .filter(([, o]) => o.hasRefund)
    .reduce((sum, [txnKey, o]) => {
      const txn = data.transactions.find((t) => t.txnKey === txnKey)
      return sum + (o.refundAmount ?? txn?.amount ?? 0)
    }, 0)

  const totalCredits = data.transactions
    .filter((t) => t.direction === 'Credit')
    .reduce((s, t) => s + t.amount, 0)

  const totalDebits = data.transactions
    .filter((t) => t.direction === 'Debit')
    .reduce((s, t) => s + t.amount, 0)

  return { totalBurn, adjustedBurn, dailyAvg, weeklyAvg, pendingRefunds, totalCredits, totalDebits, burnDays }
}

export function getTopVendors(transactions: Transaction[], topN = 20) {
  const map: Record<string, { total: number; count: number; category: string }> = {}
  for (const t of transactions) {
    if (t.direction !== 'Debit' || t.includedInBurn !== 'Y') continue
    if (!map[t.merchant]) map[t.merchant] = { total: 0, count: 0, category: t.category }
    map[t.merchant].total += t.amount
    map[t.merchant].count += 1
  }
  return Object.entries(map)
    .map(([merchant, d]) => ({ merchant, ...d }))
    .sort((a, b) => b.total - a.total)
    .slice(0, topN)
}

export const CHART_COLORS = [
  '#0ea5e9',
  '#f97316',
  '#22c55e',
  '#a855f7',
  '#ec4899',
  '#eab308',
  '#14b8a6',
  '#6366f1',
  '#f43f5e',
  '#84cc16',
]

export const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': '#f97316',
  Groceries: '#22c55e',
  'Transport/Travel': '#0ea5e9',
  Campus: '#a855f7',
  Misc: '#94a3b8',
  Investments: '#6366f1',
  Transfers: '#ec4899',
  Income: '#14b8a6',
  'UPI Lite': '#eab308',
  'Cash Withdrawal': '#f43f5e',
}

export function cn(...inputs: (string | undefined | null | false)[]): string {
  return inputs.filter(Boolean).join(' ')
}
