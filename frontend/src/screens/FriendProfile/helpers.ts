import { WeeklyActivityDay } from '@/src/components/WeeklyActivityCard/types'
import {
    FriendMachineHighlight,
    FriendMachineSet,
    FriendSummary,
} from '@/src/dtos/Friend'
import { TranslationKey } from '@/src/translates'
import { formatDurationSeconds } from '@/src/utils/workoutRecords'

type Translator = (
    key: TranslationKey,
    params?: Record<string, number | string>,
) => string

const WEEKDAY_KEYS: TranslationKey[] = [
    'common.daysShort.sunday',
    'common.daysShort.monday',
    'common.daysShort.tuesday',
    'common.daysShort.wednesday',
    'common.daysShort.thursday',
    'common.daysShort.friday',
    'common.daysShort.saturday',
]

export type FriendDashboardStats = {
    streak: number
    recentWorkoutDays: number
    monthlyWorkoutDays: number
    lastWorkoutLabel: string | null
    friendsSinceLabel: string
    weekActivity: WeeklyActivityDay[]
}

function startOfLocalDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, amount: number) {
    const next = new Date(date)
    next.setDate(next.getDate() + amount)
    return next
}

function toDayKey(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

function diffInDays(from: Date, to: Date) {
    return Math.round(
        (startOfLocalDay(from).getTime() - startOfLocalDay(to).getTime()) /
            (1000 * 60 * 60 * 24),
    )
}

function formatRelativeDay(
    date: Date,
    now: Date,
    locale: string,
    t: Translator,
) {
    const diff = diffInDays(now, date)
    if (diff === 0) return t('common.relative.today')
    if (diff === 1) return t('common.relative.yesterday')
    if (diff > 1 && diff < 7) return t('home.relative.daysAgo', { count: diff })

    return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
}

function parseWorkoutDays(workoutDates: string[]) {
    return workoutDates.map((key) => {
        const [year, month, day] = key.split('-').map(Number)
        return {
            key,
            date: new Date(year, month - 1, day),
        }
    })
}

function computeStreak(dates: Date[], now: Date) {
    if (dates.length === 0) return 0

    const latest = dates[dates.length - 1]
    const today = startOfLocalDay(now)
    const yesterday = addDays(today, -1)

    if (
        latest.getTime() !== today.getTime() &&
        latest.getTime() !== yesterday.getTime()
    ) {
        return 0
    }

    let streak = 1
    let cursor = latest
    for (let index = dates.length - 2; index >= 0; index -= 1) {
        const expected = addDays(cursor, -1)
        if (dates[index].getTime() !== expected.getTime()) {
            break
        }
        streak += 1
        cursor = dates[index]
    }
    return streak
}

export function buildFriendDashboardStats(
    summary: FriendSummary,
    locale: string,
    t: Translator,
): FriendDashboardStats {
    const now = new Date()
    const today = startOfLocalDay(now)
    const workoutDays = parseWorkoutDays(summary.workoutDates)
    const trainedKeys = new Set(workoutDays.map((item) => item.key))

    const weekActivity: WeeklyActivityDay[] = []
    for (let offset = 6; offset >= 0; offset -= 1) {
        const date = addDays(today, -offset)
        const key = toDayKey(date)
        weekActivity.push({
            key,
            weekdayLabel: t(WEEKDAY_KEYS[date.getDay()]),
            dayNumber: date.getDate(),
            isTrained: trainedKeys.has(key),
            isToday: offset === 0,
        })
    }

    const recentWorkoutDays = workoutDays.filter((item) => {
        const diff = diffInDays(today, item.date)
        return diff >= 0 && diff < 7
    }).length

    const monthlyWorkoutDays = workoutDays.filter((item) => {
        const diff = diffInDays(today, item.date)
        return diff >= 0 && diff < 30
    }).length

    const lastWorkout = workoutDays[workoutDays.length - 1]
    const friendsSinceDate = new Date(summary.friend.friendsSince)
    const friendsSinceLabel = Number.isNaN(friendsSinceDate.getTime())
        ? ''
        : friendsSinceDate.toLocaleDateString(locale, {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
          })

    return {
        streak: computeStreak(
            workoutDays.map((item) => item.date),
            now,
        ),
        recentWorkoutDays,
        monthlyWorkoutDays,
        lastWorkoutLabel: lastWorkout
            ? formatRelativeDay(lastWorkout.date, now, locale, t)
            : null,
        friendsSinceLabel,
        weekActivity,
    }
}

export function formatMachineHighlightMetric(
    machine: Pick<FriendMachineHighlight, 'metricKind' | 'bestMetricValue'>,
    kgUnit: string,
) {
    if (machine.metricKind === 'duration') {
        return formatDurationSeconds(machine.bestMetricValue)
    }

    if (machine.metricKind === 'reps') {
        return `${Math.round(machine.bestMetricValue)} reps`
    }

    return `${Math.round(machine.bestMetricValue).toLocaleString()} ${kgUnit}`
}

function formatCompactWeight(weight: number) {
    if (Number.isInteger(weight)) return String(weight)
    return weight.toFixed(1).replace(/\.0$/, '')
}

export function formatMachineSetItem(
    set: FriendMachineSet,
    metricKind: 'weight' | 'reps' | 'duration',
    kgUnit: string,
) {
    if (metricKind === 'duration') {
        return formatDurationSeconds(set.durationSeconds)
    }
    if (metricKind === 'reps') {
        return `${set.reps} reps`
    }
    const weightLabel = `${formatCompactWeight(set.weight)}${kgUnit}`
    return set.reps > 0 ? `${weightLabel}×${set.reps}` : weightLabel
}

export function formatMachineSetsSummary(
    sets: FriendMachineSet[] | undefined,
    metricKind: 'weight' | 'reps' | 'duration',
    kgUnit: string,
) {
    if (!sets || sets.length === 0) return ''
    return sets
        .map((set) => formatMachineSetItem(set, metricKind, kgUnit))
        .join(' · ')
}
