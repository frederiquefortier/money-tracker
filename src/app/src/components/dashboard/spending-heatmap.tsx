import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { DashboardCard, Figure } from '#/components/dashboard/dashboard-card'
import { EmptyState } from '#/components/lists/list-card'
import { Skeleton } from '#/components/feedback/skeleton'
import { DayGrid, DaysCount } from '#/components/dashboard/day-grid'
import { useLocale } from '#/hooks/app/use-locale'
import {
  heatLevel,
  heatSteps,
  monthCounts,
} from '#/lib/dashboard/daily-spending'
import { daySearch } from '#/lib/dashboard/drill-down'
import type { DaySpent } from '#/lib/dashboard/daily-spending'
import { formatDay } from '#/lib/shared/format'
import { daysGoneBy, monthsOf } from '#/lib/shared/months'
import { cn } from '#/lib/utils'

// No spending and days to come in one neutral grey, then four steps of the spending red,
// one hue light to dark; a missing rate darker grey.
const HEAT_FILLS = {
  none: 'color-mix(in oklch, var(--muted-foreground) 7%, var(--card))',
  levels: [25, 50, 75, 100].map(
    (p) => `color-mix(in oklch, var(--flow-spent) ${p}%, var(--card))`,
  ),
  missing: 'color-mix(in oklch, var(--muted-foreground) 50%, var(--card))',
}

/** A day's fill for what it cost; undefined spent is a day without spending. */
function heatFill(
  spent: string | null | undefined,
  steps: ReadonlyArray<number>,
): string {
  if (spent === null) return HEAT_FILLS.missing
  const level = heatLevel(Number(spent ?? 0), steps)
  return level === 0 ? HEAT_FILLS.none : HEAT_FILLS.levels[level - 1]
}

/** The hovered day and what it cost, or nothing yet. */
function Caption({
  day,
  byDay,
  currency,
}: {
  day: string | null
  byDay: ReadonlyMap<string, string | null>
  currency: string
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (!day) return <span />
  const spent = byDay.has(day) ? (byDay.get(day) ?? null) : '0'
  return (
    <span className="text-xs">
      <span className="text-muted-foreground first-letter:uppercase">
        {formatDay(day, locale)}
      </span>{' '}
      {spent === '0' ? (
        t('dashboard.heatmap.nothing')
      ) : (
        <Figure amount={spent} currency={currency} className="font-semibold" />
      )}
    </span>
  )
}

/**
 * The year as a heat map of what I spent each day: the darker, the
 * more, in steps at the year's quartiles. Each month shows its count of spending
 * transactions. Hovering a day names it and its amount.
 */
export function SpendingHeatmap({
  year,
  today,
  days,
  failed,
  currency,
}: {
  year: string
  today: string
  /** Null while loading. */
  days: ReadonlyArray<DaySpent> | null
  failed: boolean
  currency: string
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [hovered, setHovered] = useState<string | null>(null)
  const count = days?.filter((d) => d.spent !== null).length ?? 0
  const range = { from: `${year}-01-01`, to: `${year}-12-31` }
  const total = daysGoneBy(range, today)
  const byDay = new Map((days ?? []).map((d) => [d.day, d.spent]))
  const steps = heatSteps(days ?? [])
  const counts = monthCounts(days ?? [])
  const countOf = (month: string) =>
    days && month <= today.slice(0, 7) ? (counts.get(month) ?? 0) : undefined
  return (
    <DashboardCard
      title={t('dashboard.heatmap.title')}
      className="justify-between"
      actions={
        days ? (
          <DaysCount
            count={count}
            total={total}
            label={t('dashboard.heatmap.daysLabel', { count, total })}
          />
        ) : (
          !failed && <Skeleton className="w-24 text-sm" />
        )
      }
    >
      {failed ? (
        <EmptyState>{t('dashboard.heatmap.failed')}</EmptyState>
      ) : (
        <>
          {/* While the days load, the empty grid pulses as their skeleton. */}
          <div
            role="img"
            aria-busy={!days}
            aria-label={
              days
                ? t('dashboard.heatmap.label', { year, count })
                : t('common.loading')
            }
            className={cn(!days && 'animate-pulse motion-reduce:animate-none')}
          >
            <DayGrid
              months={monthsOf(range)}
              today={today}
              countOf={countOf}
              fillOf={(day, future) =>
                future ? HEAT_FILLS.none : heatFill(byDay.get(day), steps)
              }
              onHover={setHovered}
              onOpen={(day) =>
                void navigate({
                  to: '/transactions',
                  search: daySearch({ unit: 'year', year }, day),
                })
              }
            />
          </div>
          {/* Room kept for the hovered day, so the card never changes height. */}
          <p className="h-5 truncate text-xs leading-5">
            <Caption day={hovered} byDay={byDay} currency={currency} />
          </p>
        </>
      )}
    </DashboardCard>
  )
}
