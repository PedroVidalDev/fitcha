import { MachineLeaderboardEntry } from '@/src/dtos/Friend'
import { formatDurationSeconds } from '@/src/utils/workoutRecords'
import { LEADERBOARD_RANK_COLORS } from './consts'

export function getLeaderboardRankColor(rank: number, fallback: string) {
    return LEADERBOARD_RANK_COLORS[rank] ?? fallback
}

export function formatLeaderboardMetric(
    entry: Pick<MachineLeaderboardEntry, 'metricKind' | 'metricValue'>,
    kgUnit: string,
    compact = false,
) {
    if (entry.metricKind === 'duration') {
        return formatDurationSeconds(entry.metricValue)
    }

    if (entry.metricKind === 'reps') {
        return `${Math.round(entry.metricValue)} reps`
    }

    const rounded = Math.round(entry.metricValue)
    if (compact && rounded >= 1000) {
        const compactValue = (rounded / 1000).toFixed(rounded >= 10000 ? 0 : 1)
        return `${compactValue.replace(/\.0$/, '')}k ${kgUnit}`
    }

    return `${rounded.toLocaleString()} ${kgUnit}`
}
