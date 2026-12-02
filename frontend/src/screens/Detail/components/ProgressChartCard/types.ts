import { HistoryEntry } from '@/src/dtos/HistoryEntry'
import { Machine } from '@/src/dtos/Machine'
import { HistoryPeriod } from '@/src/services/history'

export type ProgressChartCardProps = {
    history: HistoryEntry[]
    machine: Machine
    width: number
    period?: HistoryPeriod
    isLoading?: boolean
    onChangePeriod?: (period: HistoryPeriod) => void
}

export type ProgressDatum = {
    id: string
    index: number
    label: string
    value: number
    sequence: string
    metricText: string
}
