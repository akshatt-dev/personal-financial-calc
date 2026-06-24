export interface Transaction {
  date: string
  source: string
  rawRemark: string
  merchant: string
  direction: 'Debit' | 'Credit'
  amount: number
  category: string
  includedInBurn: 'Y' | 'N'
  exclusionReason: string
  txnKey: string
}

export interface DailyRow {
  day: string
  operatingSpend: number
  txns: number
  vsTarget: string
}

export interface WeeklyRow {
  isoWeek: string
  operatingSpend: number
  txns: number
  days: number
  dailyAvg: number
  topCategory: string
}

export interface MonthlyRow {
  month: string
  operatingSpend: number
  txns: number
  income: number
  netCashFlow: number
}

export interface CategoryRow {
  category: string
  total: number
  months: Record<string, number>
}

export interface DashboardData {
  meta: {
    lastUpdated: string
    totalTxns: number
  }
  transactions: Transaction[]
  daily: DailyRow[]
  weekly: WeeklyRow[]
  monthly: MonthlyRow[]
  categories: CategoryRow[]
}

export interface Override {
  isOfficial: boolean
  hasRefund: boolean
  refundAmount: number | null
  notes: string
}

export type OverridesMap = Record<string, Override>
