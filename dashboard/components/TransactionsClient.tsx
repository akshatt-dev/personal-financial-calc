'use client'

import { useState, useEffect, useMemo } from 'react'
import { DashboardData, Transaction, Override, OverridesMap } from '@/lib/types'
import { getOverrides, setOverride } from '@/lib/overrides'
import { formatCurrency, formatDate } from '@/lib/data'
import EditDrawer from './EditDrawer'
import { Search, Download, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'

const PAGE_SIZE = 25

export default function TransactionsClient({ data }: { data: DashboardData }) {
  const [overrides, setOverrides] = useState<OverridesMap>({})
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [directionFilter, setDirectionFilter] = useState('All')
  const [showOfficialOnly, setShowOfficialOnly] = useState(false)
  const [showRefundOnly, setShowRefundOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [editTxn, setEditTxn] = useState<Transaction | null>(null)

  useEffect(() => {
    setOverrides(getOverrides())
  }, [])

  const categories = useMemo(() => {
    const cats = Array.from(new Set(data.transactions.map((t) => t.category))).sort()
    return ['All', ...cats]
  }, [data.transactions])

  const filtered = useMemo(() => {
    return data.transactions
      .filter((t) => {
        if (search) {
          const q = search.toLowerCase()
          if (
            !t.merchant.toLowerCase().includes(q) &&
            !t.rawRemark.toLowerCase().includes(q) &&
            !t.category.toLowerCase().includes(q)
          )
            return false
        }
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false
        if (directionFilter !== 'All' && t.direction !== directionFilter) return false
        if (showOfficialOnly && !overrides[t.txnKey]?.isOfficial) return false
        if (showRefundOnly && !overrides[t.txnKey]?.hasRefund) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data.transactions, search, categoryFilter, directionFilter, showOfficialOnly, showRefundOnly, overrides])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function handleSaveOverride(txn: Transaction, override: Override) {
    setOverride(txn.txnKey, override)
    setOverrides(getOverrides())
    setEditTxn(null)
  }

  function handleFilter() {
    setPage(1)
  }

  function exportCsv() {
    const headers = ['Date', 'Merchant', 'Category', 'Amount', 'Direction', 'Official', 'Refund', 'Notes']
    const rows = filtered.map((t) => {
      const o = overrides[t.txnKey]
      return [
        t.date,
        `"${t.merchant}"`,
        t.category,
        t.amount,
        t.direction,
        o?.isOfficial ? 'Yes' : '',
        o?.hasRefund ? formatCurrency(o.refundAmount ?? t.amount) : '',
        `"${o?.notes ?? ''}"`,
      ].join(',')
    })
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transactions-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transactions</h1>
          <p className="text-sm text-slate-500">{filtered.length} of {data.transactions.length} shown</p>
        </div>
        <button
          onClick={exportCsv}
          className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <Download size={14} />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search merchant, remark, category…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); handleFilter() }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>

          <select
            value={directionFilter}
            onChange={(e) => { setDirectionFilter(e.target.value); handleFilter() }}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            <option>All</option>
            <option>Debit</option>
            <option>Credit</option>
          </select>
        </div>

        <div className="flex items-center gap-4">
          <SlidersHorizontal size={13} className="text-slate-400" />
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showOfficialOnly}
              onChange={(e) => { setShowOfficialOnly(e.target.checked); setPage(1) }}
              className="rounded"
            />
            Official only
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showRefundOnly}
              onChange={(e) => { setShowRefundOnly(e.target.checked); setPage(1) }}
              className="rounded"
            />
            Refund pending
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Merchant</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Category</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Amount</th>
                <th className="text-center px-4 py-3 font-medium text-slate-600">Direction</th>
                <th className="text-center px-4 py-3 font-medium text-slate-600">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                paginated.map((txn) => {
                  const o = overrides[txn.txnKey]
                  return (
                    <tr
                      key={txn.txnKey}
                      onClick={() => setEditTxn(txn)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDate(txn.date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{txn.merchant}</div>
                        {txn.rawRemark !== txn.merchant && (
                          <div className="text-xs text-slate-400 truncate max-w-xs">{txn.rawRemark}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-slate-100 text-slate-600 rounded px-2 py-0.5">
                          {txn.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        <span className={txn.direction === 'Debit' ? 'text-red-600' : 'text-green-600'}>
                          {txn.direction === 'Debit' ? '−' : '+'}
                          {formatCurrency(txn.amount)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`badge ${txn.direction === 'Debit' ? 'badge-debit' : 'badge-credit'}`}>
                          {txn.direction}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {o?.isOfficial && (
                            <span className="badge badge-official">Official</span>
                          )}
                          {o?.hasRefund && (
                            <span className="badge badge-refund">Refund</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
          <span className="text-xs text-slate-500">
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–
            {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-slate-600 font-medium px-2">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Drawer */}
      {editTxn && (
        <EditDrawer
          transaction={editTxn}
          override={overrides[editTxn.txnKey] ?? null}
          onSave={(o) => handleSaveOverride(editTxn, o)}
          onClose={() => setEditTxn(null)}
        />
      )}
    </div>
  )
}
