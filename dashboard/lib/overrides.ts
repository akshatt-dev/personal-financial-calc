import { Override, OverridesMap } from './types'

const STORAGE_KEY = 'finance-overrides'

export function getOverrides(): OverridesMap {
  if (typeof window === 'undefined') return {}
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as OverridesMap) : {}
  } catch {
    return {}
  }
}

export function setOverride(txnKey: string, override: Override): void {
  if (typeof window === 'undefined') return
  const overrides = getOverrides()
  overrides[txnKey] = override
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides))
}

export function removeOverride(txnKey: string): void {
  if (typeof window === 'undefined') return
  const overrides = getOverrides()
  delete overrides[txnKey]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides))
}

export function clearAllOverrides(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
}
