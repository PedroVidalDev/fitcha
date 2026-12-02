import { HistoryEntry } from '@/src/dtos/HistoryEntry'
import { Machine } from '@/src/dtos/Machine'
import { HistoryPeriod } from '@/src/services/history'

export type MachineHistorySectionProps = {
    machine: Machine
    history: HistoryEntry[]
    period: HistoryPeriod
    onChangePeriod: (period: HistoryPeriod) => void
    page: number
    totalPages: number
    isLoading: boolean
    errorMessage?: string
    onChangePage: (page: number) => void
    deletingHistoryId?: string
    onRequestDelete: (entry: HistoryEntry) => void
}
