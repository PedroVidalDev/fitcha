import { formatDateLabel } from '@/src/utils/formatDateLabel'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../../contexts/I18nContext'
import { CatalogMachine } from '../../../dtos/CatalogMachine'
import { MachineLeaderboardEntry } from '../../../dtos/Friend'
import { HistoryEntry } from '../../../dtos/HistoryEntry'
import { Machine } from '../../../dtos/Machine'
import {
    getBatchMachineLeaderboards,
    getMachineLeaderboard,
} from '../../../services/friends'
import {
    getMachineHistoryRecord,
    HistoryApiEntry,
    HistoryPeriod,
    TransferMachineHistoryInput,
} from '../../../services/history'
import {
    loadMachineHistoryData,
    deleteMachineHistoryData,
    transferMachineHistoryData,
} from '../../../services/machineHistoryData'
import {
    getCachedMachineData,
    loadMachineData,
    updateMachinePhotoData,
} from '../../../services/machineData'
import {
    getCachedWorkoutData,
    loadWorkoutData,
} from '../../../services/workoutData'

const HISTORY_PAGE_LIMIT = 10
const CHART_HISTORY_LIMIT = 100

function toCatalogPreviewMachine(catalogMachine: CatalogMachine): Machine {
    return {
        id: catalogMachine.id,
        catalogMachineId: catalogMachine.id,
        name: catalogMachine.name,
        description: catalogMachine.description,
        instructions: catalogMachine.instructions,
        photo: catalogMachine.photo,
        images: catalogMachine.images,
        categoryKey: catalogMachine.categoryKey,
        substitutionGroup: catalogMachine.substitutionGroup,
        trackingType: catalogMachine.trackingType,
        requiresWeight: catalogMachine.requiresWeight,
    }
}

export function useMachineDetail(
    machineId: string,
    catalogMachine?: CatalogMachine,
) {
    const { locale, t } = useI18n()
    const [machine, setMachine] = useState<Machine | null>(() =>
        catalogMachine ? toCatalogPreviewMachine(catalogMachine) : null,
    )
    const [resolvedMachineId, setResolvedMachineId] = useState<string | null>(
        catalogMachine ? null : machineId,
    )
    const [period, setPeriod] = useState<HistoryPeriod>('all')
    const [rawHistory, setRawHistory] = useState<HistoryApiEntry[]>([])
    const [chartRawHistory, setChartRawHistory] = useState<HistoryApiEntry[]>(
        [],
    )
    const [allTimeRecentHistory, setAllTimeRecentHistory] = useState<
        HistoryApiEntry[]
    >([])
    const [recordEntry, setRecordEntry] = useState<HistoryApiEntry | null>(null)
    const [leaderboardEntries, setLeaderboardEntries] = useState<
        MachineLeaderboardEntry[]
    >([])
    const [historyPage, setHistoryPage] = useState(1)
    const [historyTotalPages, setHistoryTotalPages] = useState(0)
    const [isHistoryLoading, setIsHistoryLoading] = useState(!catalogMachine)
    const [isChartLoading, setIsChartLoading] = useState(!catalogMachine)
    const [historyError, setHistoryError] = useState('')
    const historyRequestIdRef = useRef(0)
    const chartRequestIdRef = useRef(0)

    const formatEntries = useCallback(
        (entries: HistoryApiEntry[]): HistoryEntry[] =>
            entries.map((entry) => ({
                id: entry.id,
                sets: entry.sets,
                date: entry.date,
                label: formatDateLabel(entry.date, locale, t),
            })),
        [locale, t],
    )

    const history = useMemo(
        () => formatEntries(rawHistory),
        [formatEntries, rawHistory],
    )

    const chartHistory = useMemo(
        () => formatEntries(chartRawHistory),
        [chartRawHistory, formatEntries],
    )

    const recordHistory = useMemo(() => {
        const entries = [...allTimeRecentHistory]
        if (
            recordEntry &&
            !entries.some((entry) => entry.id === recordEntry.id)
        ) {
            entries.push(recordEntry)
        }
        return formatEntries(entries)
    }, [allTimeRecentHistory, formatEntries, recordEntry])

    const loadRecord = useCallback(async (targetMachineId: string) => {
        try {
            const entry = await getMachineHistoryRecord(targetMachineId)
            setRecordEntry(entry)
        } catch {
            setRecordEntry(null)
        }
    }, [])

    const loadLeaderboard = useCallback(
        async (targetMachineId: string, fallbackCatalogId?: string) => {
            try {
                if (targetMachineId) {
                    const response =
                        await getMachineLeaderboard(targetMachineId)
                    setLeaderboardEntries(response.entries)
                    return
                }

                if (fallbackCatalogId) {
                    const response = await getBatchMachineLeaderboards([
                        fallbackCatalogId,
                    ])
                    setLeaderboardEntries(
                        response.byCatalogMachine[fallbackCatalogId] ?? [],
                    )
                    return
                }

                setLeaderboardEntries([])
            } catch {
                setLeaderboardEntries([])
            }
        },
        [],
    )

    const loadHistoryPageForMachine = useCallback(
        async (
            targetMachineId: string,
            page: number,
            targetPeriod: HistoryPeriod,
        ) => {
            const requestId = ++historyRequestIdRef.current
            setIsHistoryLoading(true)
            setHistoryError('')

            try {
                const response = await loadMachineHistoryData(
                    targetMachineId,
                    page,
                    HISTORY_PAGE_LIMIT,
                    targetPeriod,
                )
                if (requestId !== historyRequestIdRef.current) return
                setRawHistory(response.items)
                setHistoryPage(response.page)
                setHistoryTotalPages(response.totalPages)
            } catch (error) {
                if (requestId !== historyRequestIdRef.current) return
                setHistoryError(
                    error instanceof Error
                        ? error.message
                        : t('services.history.loadError'),
                )
            } finally {
                if (requestId === historyRequestIdRef.current) {
                    setIsHistoryLoading(false)
                }
            }
        },
        [t],
    )

    const loadChartHistoryForMachine = useCallback(
        async (targetMachineId: string, targetPeriod: HistoryPeriod) => {
            const requestId = ++chartRequestIdRef.current
            setIsChartLoading(true)

            try {
                const response = await loadMachineHistoryData(
                    targetMachineId,
                    1,
                    CHART_HISTORY_LIMIT,
                    targetPeriod,
                )
                if (requestId !== chartRequestIdRef.current) return
                setChartRawHistory(response.items)
                if (targetPeriod === 'all') {
                    setAllTimeRecentHistory(response.items)
                }
            } catch {
                if (requestId !== chartRequestIdRef.current) return
                setChartRawHistory([])
            } finally {
                if (requestId === chartRequestIdRef.current) {
                    setIsChartLoading(false)
                }
            }
        },
        [],
    )

    const changeHistoryPage = useCallback(
        async (page: number) => {
            if (!resolvedMachineId) return
            await loadHistoryPageForMachine(resolvedMachineId, page, period)
        },
        [loadHistoryPageForMachine, period, resolvedMachineId],
    )

    const changePeriod = useCallback(
        async (nextPeriod: HistoryPeriod) => {
            if (nextPeriod === period) return
            setPeriod(nextPeriod)
            setHistoryPage(1)

            if (!resolvedMachineId) return
            await Promise.all([
                loadHistoryPageForMachine(resolvedMachineId, 1, nextPeriod),
                loadChartHistoryForMachine(resolvedMachineId, nextPeriod),
            ])
        },
        [
            loadChartHistoryForMachine,
            loadHistoryPageForMachine,
            period,
            resolvedMachineId,
        ],
    )

    useEffect(() => {
        let active = true
        setPeriod('all')
        setRawHistory([])
        setChartRawHistory([])
        setAllTimeRecentHistory([])
        setRecordEntry(null)
        setLeaderboardEntries([])
        setHistoryPage(1)
        setHistoryTotalPages(0)
        setHistoryError('')

        if (catalogMachine) {
            setMachine(toCatalogPreviewMachine(catalogMachine))
            setResolvedMachineId(null)
            setIsHistoryLoading(false)
            setIsChartLoading(false)

            void (async () => {
                const cachedData = await getCachedWorkoutData()
                let linkedMachine = Object.values(cachedData.machines).find(
                    (item) => item.catalogMachineId === catalogMachine.id,
                )

                if (!linkedMachine) {
                    try {
                        const freshData = await loadWorkoutData()
                        linkedMachine = Object.values(freshData.machines).find(
                            (item) =>
                                item.catalogMachineId === catalogMachine.id,
                        )
                    } catch {
                        // Keep catalog preview when workout data cannot refresh.
                    }
                }

                if (!active || !linkedMachine) {
                    if (active) {
                        void loadLeaderboard('', catalogMachine.id)
                    }
                    return
                }

                setResolvedMachineId(linkedMachine.id)
                setMachine(linkedMachine)

                try {
                    const [loadedMachine] = await Promise.all([
                        loadMachineData(linkedMachine.id),
                        loadHistoryPageForMachine(linkedMachine.id, 1, 'all'),
                        loadChartHistoryForMachine(linkedMachine.id, 'all'),
                        loadRecord(linkedMachine.id),
                        loadLeaderboard(linkedMachine.id),
                    ])
                    if (active) setMachine(loadedMachine)
                } catch {
                    // Keep linked machine visible when refresh fails.
                }
            })()

            return () => {
                active = false
                historyRequestIdRef.current += 1
                chartRequestIdRef.current += 1
            }
        }

        setMachine(null)
        setResolvedMachineId(machineId)

        void (async () => {
            const cachedMachine = await getCachedMachineData(machineId)
            if (active && cachedMachine) setMachine(cachedMachine)

            try {
                const [loadedMachine] = await Promise.all([
                    loadMachineData(machineId),
                    loadHistoryPageForMachine(machineId, 1, 'all'),
                    loadChartHistoryForMachine(machineId, 'all'),
                    loadRecord(machineId),
                    loadLeaderboard(machineId),
                ])
                if (active) setMachine(loadedMachine)
            } catch {
                // The cached machine remains visible when the refresh fails.
            }
        })()

        return () => {
            active = false
            historyRequestIdRef.current += 1
            chartRequestIdRef.current += 1
        }
    }, [
        catalogMachine,
        loadChartHistoryForMachine,
        loadHistoryPageForMachine,
        loadLeaderboard,
        loadRecord,
        machineId,
    ])

    const updatePhoto = useCallback(
        async (uri: string) => {
            if (!resolvedMachineId) return
            const updatedMachine = await updateMachinePhotoData(
                resolvedMachineId,
                uri,
            )
            setMachine(updatedMachine)
        },
        [resolvedMachineId],
    )

    const removePhoto = useCallback(async () => {
        if (!resolvedMachineId) return
        const updatedMachine = await updateMachinePhotoData(resolvedMachineId)
        setMachine(updatedMachine)
    }, [resolvedMachineId])

    const deleteHistoryEntry = useCallback(
        async (historyId: string) => {
            if (!resolvedMachineId) return
            await deleteMachineHistoryData(historyId)
            const targetPage =
                rawHistory.length === 1 && historyPage > 1
                    ? historyPage - 1
                    : historyPage
            await Promise.all([
                loadHistoryPageForMachine(
                    resolvedMachineId,
                    targetPage,
                    period,
                ),
                loadChartHistoryForMachine(resolvedMachineId, period),
                loadRecord(resolvedMachineId),
                loadLeaderboard(resolvedMachineId),
            ])
        },
        [
            historyPage,
            loadChartHistoryForMachine,
            loadHistoryPageForMachine,
            loadLeaderboard,
            loadRecord,
            period,
            rawHistory.length,
            resolvedMachineId,
        ],
    )

    const transferHistory = useCallback(
        async (input: TransferMachineHistoryInput) => {
            if (!resolvedMachineId) {
                throw new Error(t('services.history.transferError'))
            }
            const response = await transferMachineHistoryData(
                resolvedMachineId,
                input,
            )
            setRawHistory([])
            setChartRawHistory([])
            setAllTimeRecentHistory([])
            setRecordEntry(null)
            setHistoryPage(1)
            setHistoryTotalPages(0)
            return response
        },
        [resolvedMachineId, t],
    )

    return {
        machine,
        isCatalogPreview: Boolean(catalogMachine && !resolvedMachineId),
        period,
        changePeriod,
        history,
        chartHistory,
        recordHistory,
        leaderboardEntries,
        historyPage,
        historyTotalPages,
        isHistoryLoading,
        isChartLoading,
        historyError,
        changeHistoryPage,
        updatePhoto,
        removePhoto,
        deleteHistoryEntry,
        transferHistory,
    }
}
