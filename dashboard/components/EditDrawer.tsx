'use client'

import { useState, useEffect } from 'react'
import { Transaction, Override } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/data'
import { X, Briefcase, RefreshCcw } from 'lucide-react'

interface EditDrawerProps {
  transaction: Transaction
  override: Override | null
  onSave: (override: Override) => void
  onClose: () => void
}

export default function EditDrawer({ transaction, override, onSave, onClose }: EditDrawerProps) {
  const [isOfficial, setIsOfficial] = useState(override?.isOfficial ?? false)
  const [hasRefund, setHasRefund] = useState(override?.hasRefund ?? false)
  const [refundAmount, setRefundAmount] = useState<string>(
    String(override?.refundAmount ?? transaction.amount)
  )
  const [notes, setNotes] = useState(override?.notes ?? '')

  useEffect(() => {
    setIsOfficial(override?.isOfficial ?? false)
    setHasRefund(override?.hasRefund ?? false)
    setRefundAmount(String(override?.refundAmount ?? transaction.amount))
    setNotes(override?.notes ?? '')
  }, [override, transaction])

  function handleSave() {
    onSave({
      isOfficial,
      hasRefund,
      refundAmount: hasRefund ? parseFloat(refundAmount) || transaction.amount : null,
      notes,
    })
  }

  function handleClear() {
    onSave({ isOfficial: false, hasRefund: false, refundAmount: null, notes: '' })
  }

  const hasAnyOverride = override?.isOfficial || override?.hasRefund || override?.notes

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-semibold text-slate-900">Edit Transaction</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Transaction details */}
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-semibold text-slate-900 text-sm">{transaction.merchant}</p>
              <p className="text-xs text-slate-500 mt-0.5">{formatDate(transaction.date)}</p>
              <span className="inline-block mt-1.5 text-xs bg-slate-200 text-slate-600 rounded px-2 py-0.5">
                {transaction.category}
              </span>
            </div>
            <div className="text-right">
              <p
                className={`text-lg font-bold ${
                  transaction.direction === 'Debit' ? 'text-red-600' : 'text-green-600'
                }`}
              >
                {transaction.direction === 'Debit' ? '−' : '+'}
                {formatCurrency(transaction.amount)}
              </p>
              <p className="text-xs text-slate-400">{transaction.source}</p>
            </div>
          </div>
          {transaction.rawRemark !== transaction.merchant && (
            <p className="text-xs text-slate-400 mt-2 italic truncate">
              &ldquo;{transaction.rawRemark}&rdquo;
            </p>
          )}
        </div>

        {/* Overrides form */}
        <div className="flex-1 overflow-auto px-5 py-5 space-y-6">
          {/* Official toggle */}
          <div>
            <label className="flex items-start gap-3 cursor-pointer group">
              <div className="mt-0.5">
                <input
                  type="checkbox"
                  checked={isOfficial}
                  onChange={(e) => setIsOfficial(e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    isOfficial ? 'bg-blue-600' : 'bg-slate-300'
                  }`}
                  onClick={() => setIsOfficial(!isOfficial)}
                >
                  <div
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      isOfficial ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Briefcase size={14} className="text-blue-600" />
                  <span className="text-sm font-medium text-slate-800">Official / Work expense</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Excludes this transaction from personal burn rate
                </p>
              </div>
            </label>
          </div>

          {/* Refund toggle */}
          <div>
            <label className="flex items-start gap-3 cursor-pointer">
              <div className="mt-0.5">
                <div
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                    hasRefund ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                  onClick={() => setHasRefund(!hasRefund)}
                >
                  <div
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      hasRefund ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <RefreshCcw size={14} className="text-amber-600" />
                  <span className="text-sm font-medium text-slate-800">Refund pending</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mark as expecting reimbursement
                </p>
              </div>
            </label>

            {hasRefund && (
              <div className="mt-3 ml-14">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Refund amount (₹)
                </label>
                <input
                  type="number"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  placeholder={String(transaction.amount)}
                />
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Optional notes about this transaction..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
        </div>

        {/* Footer buttons */}
        <div className="px-5 py-4 border-t border-slate-200 flex gap-3">
          <button
            onClick={handleSave}
            className="flex-1 bg-slate-900 hover:bg-slate-700 text-white text-sm font-medium py-2.5 rounded-lg transition-colors"
          >
            Save
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2.5 rounded-lg transition-colors"
          >
            Cancel
          </button>
          {hasAnyOverride && (
            <button
              onClick={handleClear}
              className="px-3 bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium py-2.5 rounded-lg transition-colors"
              title="Clear overrides"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>
    </>
  )
}
