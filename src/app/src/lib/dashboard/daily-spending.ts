import type { CategoryKind } from '#/lib/categories/category'
import { Sum } from '#/lib/dashboard/dashboard'

// The year's heat map: what I spent each day, my share net of
// repayments as every dashboard figure (ADR-063), from expense categories only so a day
// adds up to the month's Dépensé. A refund booked in an expense category lowers its day.

export type DaySpent = {
  /** "2026-03-14" */
  day: string
  /** Positive when money went out; null when a rate is missing. */
  spent: string | null
  /** Transactions with a line in an expense category, a split counted once. */
  count: number
}

export type SpendingLine = {
  transactionId: string
  occurredOn: string
  categoryId: string | null
  amount: string | null
}

export function dailySpending(
  lines: ReadonlyArray<SpendingLine>,
  kindOf: ReadonlyMap<string, CategoryKind>,
): Array<DaySpent> {
  const byDay = new Map<string, { sum: Sum; ids: Set<string> }>()
  for (const line of lines) {
    if (!line.categoryId || kindOf.get(line.categoryId) !== 'expense') continue
    const entry = byDay.get(line.occurredOn) ?? {
      sum: new Sum(),
      ids: new Set<string>(),
    }
    entry.sum.add(line.amount, -1n)
    entry.ids.add(line.transactionId)
    byDay.set(line.occurredOn, entry)
  }
  return [...byDay]
    .map(([day, { sum, ids }]) => ({ day, spent: sum.value, count: ids.size }))
    .filter((d) => d.spent === null || Number(d.spent) !== 0)
    .sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * The upper bound of each of four levels above nothing, at the quartiles of the year's
 * spending days, so one large day does not wash out the others. Numbers for the colour
 * only.
 */
export function heatSteps(days: ReadonlyArray<DaySpent>): Array<number> {
  const spent = days
    .map((d) => (d.spent === null ? 0 : Number(d.spent)))
    .filter((v) => v > 0)
    .sort((a, b) => a - b)
  if (spent.length === 0) return []
  const at = (q: number) =>
    spent[Math.min(spent.length - 1, Math.floor(q * spent.length))]
  return [at(0.25), at(0.5), at(0.75), spent[spent.length - 1]]
}

/** 0 for nothing spent, then 1 to 4. */
export function heatLevel(spent: number, steps: ReadonlyArray<number>): number {
  if (spent <= 0) return 0
  const index = steps.findIndex((step) => spent <= step)
  return index < 0 ? steps.length : index + 1
}

/** Each month's transaction count, keyed "2026-03". */
export function monthCounts(
  days: ReadonlyArray<DaySpent>,
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const d of days) {
    const month = d.day.slice(0, 7)
    counts.set(month, (counts.get(month) ?? 0) + d.count)
  }
  return counts
}
