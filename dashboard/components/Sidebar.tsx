'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, ArrowLeftRight, BarChart2, TrendingUp } from 'lucide-react'

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { href: '/analytics', label: 'Analytics', icon: BarChart2 },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-56 bg-slate-900 text-white flex flex-col py-6 shrink-0">
      <div className="px-5 mb-8">
        <div className="flex items-center gap-2 mb-1">
          <TrendingUp size={20} className="text-sky-400" />
          <h1 className="text-base font-bold tracking-tight">Finance</h1>
        </div>
        <p className="text-xs text-slate-500 pl-7">Personal Tracker</p>
      </div>

      <nav className="px-3 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto px-5 pb-2">
        <p className="text-xs text-slate-600">v0.1.0</p>
      </div>
    </aside>
  )
}
