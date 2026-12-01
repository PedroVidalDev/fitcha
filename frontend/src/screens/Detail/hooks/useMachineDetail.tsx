import { formatDateLabel } from '@/src/utils/formatDateLabel'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../../contexts/I18nContext'
import { CatalogMachine } from '../../../dtos/CatalogMachine'
import { HistoryEntry } from '../../../dtos/HistoryEntry'
import { Machine } from '../../../dtos/Machine'
import {
    getMachineHistoryRecord,
    HistoryApiEntry,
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

const HISTORY_PAGE_LIMIT = 20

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
    const [rawHistory, setRawHistory] = useState<HistoryApiEntry[]>([])
    const [recentHistory, setRecentHistory] = useState<HistoryApiEntry[]>([])
    const [recordEntry, setRecordEntry] = useState<HistoryApiEntry | null>(null)
    const [historyPage, setHistoryPage] = useState(1)
    const [historyTotalPages, setHistoryTotalPages] = useState(0)
    const [isHistoryLoading, setIsHistoryLoading] = useState(!catalogMachine)
    const [historyError, setHistoryError] = useState('')
    const requestIdRef = useRef(0)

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
    const statsHistory = useMemo(() => {
        const entries = [...recentHistory]
        if (
            recordEntry &&
            !entries.some((entry) => entry.id === recordEntry.id)
        ) {
            entries.push(recordEntry)
        }
        return formatEntries(entries)
    }, [formatEntries, recentHistory, recordEntry])

    const loadRecord = useCallback(async (targetMachineId: string) => {
        try {
            const entry = await getMachineHistoryRecord(targetMachineId)
            setRecordEntry(entry)
        } catch {
            setRecordEntry(null)
        }
    }, [])

    const loadHistoryPageForMachine = useCallback(
        async (targetMachineId: string, page: number) => {
            const requestId = ++requestIdRef.current
            setIsHistoryLoading(true)
            setHistoryError('')

            try {
                const response = await loadMachineHistoryData(
                    targetMachineId,
                    page,
                    HISTORY_PAGE_LIMIT,
                )
                if (requestId !== requestIdRef.current) return
                setRawHistory(response.items)
                if (page === 1) setRecentHistory(response.items)
                setHistoryPage(response.page)
                setHistoryTotalPages(response.totalPages)
            } catch (error) {
                if (requestId !== requestIdRef.current) return
                setHistoryError(
                    error instanceof Error
                        ? error.message
                        : t('services.history.loadError'),
                )
            } finally {
                if (requestId === requestIdRef.current) {
                    setIsHistoryLoading(false)
                }
            }
        },
        [t],
    )

    const changeHistoryPage = useCallback(
        async (page: number) => {
            if (!resolvedMachineId) return
            await loadHistoryPageForMachine(resolvedMachineId, page)
        },
        [loadHistoryPageForMachine, resolvedMachineId],
    )

    useEffect(() => {
        let active = true
        setRawHistory([])
        setRecentHistory([])
        setRecordEntry(null)
        setHistoryPage(1)
        setHistoryTotalPages(0)
        setHistoryError('')

        if (catalogMachine) {
            setMachine(toCatalogPreviewMachine(catalogMachine))
            setResolvedMachineId(null)
            setIsHistoryLoading(false)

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

                if (!active || !linkedMachine) return

                setResolvedMachineId(linkedMachine.id)
                setMachine(linkedMachine)

                try {
                    const [loadedMachine] = await Promise.all([
                        loadMachineData(linkedMachine.id),
                        loadHistoryPageForMachine(linkedMachine.id, 1),
                        loadRecord(linkedMachine.id),
                    ])
                    if (active) setMachine(loadedMachine)
                } catch {
                    // Keep linked machine visible when refresh fails.
                }
            })()

            return () => {
                active = false
                requestIdRef.current += 1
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
                    loadHistoryPageForMachine(machineId, 1),
                    loadRecord(machineId),
                ])
                if (active) setMachine(loadedMachine)
            } catch {
                // The cached machine remains visible when the refresh fails.
            }
        })()

        return () => {
            active = false
            requestIdRef.current += 1
        }
    }, [catalogMachine, loadHistoryPageForMachine, loadRecord, machineId])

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
                loadHistoryPageForMachine(resolvedMachineId, targetPage),
                loadRecord(resolvedMachineId),
            ])
        },
        [
            historyPage,
            loadHistoryPageForMachine,
            loadRecord,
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
            setRecentHistory([])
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
        history,
        statsHistory,
        historyPage,
        historyTotalPages,
        isHistoryLoading,
        historyError,
        changeHistoryPage,
        updatePhoto,
        removePhoto,
        deleteHistoryEntry,
        transferHistory,
    }
}
