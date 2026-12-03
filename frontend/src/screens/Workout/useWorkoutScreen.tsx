import { AddMachineOption } from '@/src/components/AddMachineModal/types'
import { HistorySet } from '@/src/dtos/HistoryEntry'
import { useWorkoutMachines } from '@/src/hooks/useWorkoutMachines'
import { getMachineHistoryRecord } from '@/src/services/history'
import {
    DEFAULT_REST_INTERVAL_SECONDS,
    getRestIntervalSeconds,
} from '@/src/services/restTimerSettings'
import { getCachedWorkoutData } from '@/src/services/workoutData'
import {
    getHistoryEntryDuration,
    getHistoryEntryPrimaryMetric,
} from '@/src/utils/workoutRecords'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler } from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import {
    clearActiveWorkoutSession,
    getActiveWorkoutSession,
    saveActiveWorkoutSession,
} from '../../services/activeWorkout'
import {
    buildWorkoutResults,
    formatTime,
    getDurationElapsedSeconds,
    getWorkoutDraft,
    hasDraftValue,
    isDraftComplete,
    parseReps,
    parseWeight,
} from './helpers'
import { useSaveWorkout } from './hooks/useSaveWorkout'
import {
    type TemporaryWorkoutMachine,
    type UseWorkoutScreenParams,
    type WorkoutDraftFieldKey,
    type WorkoutDraftMap,
    type WorkoutDurationConfig,
    type WorkoutExerciseItem,
    type WorkoutMachine,
    type WorkoutModalConfig,
    type WorkoutPrCelebrationState,
    type WorkoutResult,
    type WorkoutSeriesField,
    type WorkoutSetKey,
    WORKOUT_SET_KEYS,
} from './types'

type MachineHistorySnapshot = {
    lastWeight: number | null
    lastSets: HistorySet[] | null
    recordSets: HistorySet[] | null
}

function getMaxWeightFromSets(sets: HistorySet[] | null): number | null {
    if (!sets || sets.length === 0) return null
    const maxWeight = Math.max(...sets.map((set) => set.weight))
    return maxWeight > 0 ? maxWeight : null
}

async function loadMachineHistorySnapshot(
    selectedMachine: Pick<AddMachineOption, 'kind' | 'id'>,
): Promise<MachineHistorySnapshot> {
    try {
        const data = await getCachedWorkoutData()
        const matchedMachineId =
            selectedMachine.kind === 'custom'
                ? selectedMachine.id
                : Object.values(data.machines).find(
                      (machine) =>
                          machine.catalogMachineId === selectedMachine.id,
                  )?.id

        if (!matchedMachineId) {
            return { lastWeight: null, lastSets: null, recordSets: null }
        }

        const summary = data.historySummary.byMachine[matchedMachineId]
        const lastSets = summary?.latest?.sets ?? null
        let recordSets = summary?.record?.sets ?? null

        if (!recordSets) {
            const remoteRecord = await getMachineHistoryRecord(
                matchedMachineId,
            ).catch(() => null)
            recordSets = remoteRecord?.sets ?? null
        }

        return {
            lastWeight: getMaxWeightFromSets(lastSets ?? recordSets),
            lastSets,
            recordSets,
        }
    } catch {
        return { lastWeight: null, lastSets: null, recordSets: null }
    }
}

function createTemporaryMachine(
    selectedMachine: AddMachineOption,
    replacesMachineId?: string,
    historySnapshot?: MachineHistorySnapshot,
): TemporaryWorkoutMachine {
    return {
        id:
            selectedMachine.kind === 'catalog'
                ? `temporary:${selectedMachine.id}`
                : selectedMachine.id,
        ...(selectedMachine.kind === 'catalog'
            ? { catalogMachineId: selectedMachine.id }
            : {}),
        isTemporary: true,
        ...(replacesMachineId ? { replacesMachineId } : {}),
        name: selectedMachine.name,
        description: selectedMachine.description,
        instructions: selectedMachine.instructions,
        photo: selectedMachine.photo,
        images: selectedMachine.images,
        categoryKey: selectedMachine.categoryKey,
        substitutionGroup: selectedMachine.substitutionGroup,
        trackingType: selectedMachine.trackingType,
        requiresWeight: selectedMachine.requiresWeight,
        lastWeight: historySnapshot?.lastWeight ?? null,
        lastSets: historySnapshot?.lastSets ?? null,
        recordSets: historySnapshot?.recordSets ?? null,
    }
}

function formatPreviousSetLabel(
    machine: WorkoutMachine,
    index: number,
    kgUnit: string,
): string {
    const sourceSet = machine.recordSets?.[index] ?? machine.lastSets?.[index]
    if (!sourceSet) return '—'

    if (machine.requiresWeight) {
        if (sourceSet.weight > 0 && sourceSet.reps > 0) {
            return `${sourceSet.weight}${kgUnit} × ${sourceSet.reps}`
        }
        return '—'
    }

    if (sourceSet.reps > 0) {
        return `${sourceSet.reps} reps`
    }

    return '—'
}

export function useWorkoutScreen(params: UseWorkoutScreenParams) {
    const { navigation, route } = params
    const workoutId = route.params.workoutId
    const shouldResume = !!route.params.resume

    const { t: translate } = useI18n()
    const { machines, refresh, isLoading } = useWorkoutMachines(workoutId)
    const saveWorkout = useSaveWorkout()

    const [currentIdx, setCurrentIdx] = useState(0)
    const [drafts, setDrafts] = useState<WorkoutDraftMap>({})
    const [temporaryMachines, setTemporaryMachines] = useState<
        TemporaryWorkoutMachine[]
    >([])
    const [removedMachineIds, setRemovedMachineIds] = useState<string[]>([])
    const [startedAt, setStartedAt] = useState(() => Date.now())
    const [elapsed, setElapsed] = useState(0)
    const [durationNowMs, setDurationNowMs] = useState(() => Date.now())
    const [defaultRestSeconds, setDefaultRestSeconds] = useState(
        DEFAULT_REST_INTERVAL_SECONDS,
    )
    const [restStartedAt, setRestStartedAt] = useState<number | null>(null)
    const [restTargetSeconds, setRestTargetSeconds] = useState(
        DEFAULT_REST_INTERVAL_SECONDS,
    )
    const [restElapsed, setRestElapsed] = useState(0)
    const [modal, setModal] = useState<WorkoutModalConfig | null>(null)
    const [prCelebration, setPrCelebration] =
        useState<WorkoutPrCelebrationState | null>(null)
    const [isSessionReady, setIsSessionReady] = useState(!shouldResume)
    const celebratedMachineIdsRef = useRef(new Set<string>())
    const celebrationSequenceRef = useRef(0)
    const allowExitRef = useRef(false)

    const sessionMachines = useMemo<WorkoutMachine[]>(() => {
        const replacements = new Map(
            temporaryMachines
                .filter((item) => !!item.replacesMachineId)
                .map((item) => [item.replacesMachineId, item]),
        )
        const plannedMachines = machines.reduce<WorkoutMachine[]>(
            (session, plannedMachine) => {
                const replacement = replacements.get(plannedMachine.id)
                if (replacement) {
                    session.push(replacement)
                } else if (!removedMachineIds.includes(plannedMachine.id)) {
                    session.push(plannedMachine)
                }
                return session
            },
            [],
        )
        const addedMachines = temporaryMachines.filter(
            (item) => !item.replacesMachineId,
        )

        return [...plannedMachines, ...addedMachines]
    }, [machines, removedMachineIds, temporaryMachines])

    const completedCount = sessionMachines.filter((item) =>
        isDraftComplete(item, drafts[item.id]),
    ).length
    const pendingCount = sessionMachines.length - completedCount
    const hasAnyDrafts = sessionMachines.some((item) =>
        hasDraftValue(item, drafts[item.id]),
    )

    const { totalVolume, totalConfirmedSets } = useMemo(() => {
        let volume = 0
        let confirmedSets = 0

        for (const item of sessionMachines) {
            const draft = getWorkoutDraft(drafts[item.id])

            if (item.trackingType === 'duration') {
                if (
                    draft.duration.startedAt === null &&
                    draft.duration.accumulatedSeconds > 0
                ) {
                    confirmedSets += 1
                }
                continue
            }

            for (const key of WORKOUT_SET_KEYS) {
                if (!draft.confirmed[key]) continue
                confirmedSets += 1
                const set = draft.sets[key]
                const reps = parseReps(set.reps)
                const weight = item.requiresWeight ? parseWeight(set.weight) : 0
                if (!Number.isNaN(reps) && reps > 0 && !Number.isNaN(weight)) {
                    volume += weight * reps
                }
            }
        }

        return {
            totalVolume: Math.round(volume),
            totalConfirmedSets: confirmedSets,
        }
    }, [drafts, sessionMachines])

    const openModal = useCallback((config: WorkoutModalConfig) => {
        setModal(config)
    }, [])

    const closeModal = useCallback(() => {
        setModal(null)
    }, [])

    const handlePrCelebrationFinished = useCallback(() => {
        setPrCelebration(null)
    }, [])

    const handleModalConfirm = useCallback(() => {
        const action = modal?.onConfirm
        closeModal()
        action?.()
    }, [closeModal, modal])

    const exitWorkoutScreen = useCallback(() => {
        allowExitRef.current = true
        navigation.goBack()
    }, [navigation])

    const clearAndExitWorkout = useCallback(async () => {
        await clearActiveWorkoutSession()
        exitWorkoutScreen()
    }, [exitWorkoutScreen])

    const isValidWeightValue = (value: string) => {
        const parsed = parseWeight(value)
        return !Number.isNaN(parsed) && parsed > 0
    }

    const isValidRepsValue = (value: string) => {
        const parsed = parseReps(value)
        return !Number.isNaN(parsed) && parsed > 0
    }

    const startRestTimer = useCallback(() => {
        setRestTargetSeconds(defaultRestSeconds)
        setRestStartedAt(Date.now())
        setRestElapsed(0)
    }, [defaultRestSeconds])

    const skipRestTimer = useCallback(() => {
        setRestStartedAt(null)
        setRestElapsed(0)
    }, [])

    const adjustRestTimer = useCallback((deltaSeconds: number) => {
        setRestTargetSeconds((prev) => Math.max(15, prev + deltaSeconds))
    }, [])

    const updateDraftField = useCallback(
        (
            machineId: string,
            field: WorkoutSetKey,
            draftField: WorkoutDraftFieldKey,
            value: string,
        ) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === machineId,
            )
            if (!targetMachine || targetMachine.trackingType !== 'sets') return

            setDrafts((prev) => {
                const machineDraft = getWorkoutDraft(prev[machineId])

                return {
                    ...prev,
                    [machineId]: {
                        ...machineDraft,
                        sets: {
                            ...machineDraft.sets,
                            [field]: {
                                ...machineDraft.sets[field],
                                [draftField]: value,
                            },
                        },
                        confirmed: {
                            ...machineDraft.confirmed,
                            [field]: false,
                        },
                    },
                }
            })
        },
        [sessionMachines],
    )

    const toggleConfirmDraftField = useCallback(
        (machineId: string, field: WorkoutSetKey) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === machineId,
            )
            if (!targetMachine || targetMachine.trackingType !== 'sets') return

            const machineDraft = getWorkoutDraft(drafts[machineId])
            const isCurrentlyConfirmed = machineDraft.confirmed[field]

            if (isCurrentlyConfirmed) {
                setDrafts((prev) => {
                    const nextDraft = getWorkoutDraft(prev[machineId])
                    return {
                        ...prev,
                        [machineId]: {
                            ...nextDraft,
                            confirmed: {
                                ...nextDraft.confirmed,
                                [field]: false,
                            },
                        },
                    }
                })
                return
            }

            const fieldIndex = WORKOUT_SET_KEYS.indexOf(field)
            const fallbackSet =
                targetMachine.recordSets?.[fieldIndex] ??
                targetMachine.lastSets?.[fieldIndex]
            const currentSet = machineDraft.sets[field]

            const resolvedWeight =
                currentSet.weight.trim() ||
                (targetMachine.requiresWeight &&
                fallbackSet?.weight &&
                fallbackSet.weight > 0
                    ? fallbackSet.weight.toString()
                    : '')
            const resolvedReps =
                currentSet.reps.trim() ||
                (fallbackSet?.reps && fallbackSet.reps > 0
                    ? fallbackSet.reps.toString()
                    : '')

            if (
                (targetMachine.requiresWeight &&
                    !isValidWeightValue(resolvedWeight)) ||
                !isValidRepsValue(resolvedReps)
            ) {
                return
            }

            const normalizedSet = {
                weight: resolvedWeight,
                reps: resolvedReps,
            }

            setDrafts((prev) => {
                const nextDraft = getWorkoutDraft(prev[machineId])

                return {
                    ...prev,
                    [machineId]: {
                        ...nextDraft,
                        sets: {
                            ...nextDraft.sets,
                            [field]: normalizedSet,
                        },
                        confirmed: {
                            ...nextDraft.confirmed,
                            [field]: true,
                        },
                    },
                }
            })

            const allSetsWillBeConfirmed = WORKOUT_SET_KEYS.every((key) =>
                key === field ? true : machineDraft.confirmed[key],
            )

            if (
                allSetsWillBeConfirmed &&
                targetMachine.recordSets &&
                targetMachine.recordSets.length > 0 &&
                !celebratedMachineIdsRef.current.has(machineId)
            ) {
                const candidateSets = WORKOUT_SET_KEYS.map((key) => {
                    const set =
                        key === field ? normalizedSet : machineDraft.sets[key]

                    return {
                        weight: targetMachine.requiresWeight
                            ? parseWeight(set.weight)
                            : 0,
                        reps: parseReps(set.reps),
                        durationSeconds: 0,
                    }
                })
                const previousRecord = getHistoryEntryPrimaryMetric(
                    { sets: targetMachine.recordSets },
                    targetMachine,
                )
                const currentRecord = getHistoryEntryPrimaryMetric(
                    { sets: candidateSets },
                    targetMachine,
                )

                if (currentRecord > previousRecord) {
                    celebratedMachineIdsRef.current.add(machineId)
                    celebrationSequenceRef.current += 1
                    setPrCelebration({
                        id: celebrationSequenceRef.current,
                        machineName: targetMachine.name,
                        metricKind: targetMachine.requiresWeight
                            ? 'weight'
                            : 'reps',
                        metricValue: currentRecord,
                    })
                }
            }

            startRestTimer()
        },
        [drafts, sessionMachines, startRestTimer],
    )

    const fillFromPrevious = useCallback(
        (machineId: string, field: WorkoutSetKey) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === machineId,
            )
            if (!targetMachine || targetMachine.trackingType !== 'sets') return

            const fieldIndex = WORKOUT_SET_KEYS.indexOf(field)
            const sourceSet =
                targetMachine.recordSets?.[fieldIndex] ??
                targetMachine.lastSets?.[fieldIndex]
            if (!sourceSet) return

            setDrafts((prev) => {
                const nextDraft = getWorkoutDraft(prev[machineId])
                return {
                    ...prev,
                    [machineId]: {
                        ...nextDraft,
                        sets: {
                            ...nextDraft.sets,
                            [field]: {
                                weight:
                                    targetMachine.requiresWeight &&
                                    sourceSet.weight > 0
                                        ? sourceSet.weight.toString()
                                        : nextDraft.sets[field].weight,
                                reps:
                                    sourceSet.reps > 0
                                        ? sourceSet.reps.toString()
                                        : nextDraft.sets[field].reps,
                            },
                        },
                    },
                }
            })
        },
        [sessionMachines],
    )

    const handleDurationAction = useCallback(
        (machineId: string) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === machineId,
            )
            if (!targetMachine || targetMachine.trackingType !== 'duration')
                return

            const now = Date.now()
            const draft = getWorkoutDraft(drafts[machineId])
            const isRunning = draft.duration.startedAt !== null

            setDrafts((prev) => {
                const nextDraft = getWorkoutDraft(prev[machineId])

                if (nextDraft.duration.startedAt !== null) {
                    const elapsedSeconds = getDurationElapsedSeconds(
                        nextDraft,
                        now,
                    )

                    return {
                        ...prev,
                        [machineId]: {
                            ...nextDraft,
                            duration: {
                                startedAt: null,
                                accumulatedSeconds: elapsedSeconds,
                            },
                        },
                    }
                }

                return {
                    ...prev,
                    [machineId]: {
                        ...nextDraft,
                        duration: {
                            startedAt: now,
                            accumulatedSeconds: 0,
                        },
                    },
                }
            })

            if (isRunning) {
                startRestTimer()
                return
            }

            skipRestTimer()
        },
        [drafts, sessionMachines, skipRestTimer, startRestTimer],
    )

    const buildResults = useCallback(
        (): WorkoutResult[] => buildWorkoutResults(sessionMachines, drafts),
        [drafts, sessionMachines],
    )

    const hydrateTemporaryMachineHistory = useCallback(
        (
            temporaryMachineId: string,
            selectedMachine: Pick<AddMachineOption, 'kind' | 'id'>,
        ) => {
            void loadMachineHistorySnapshot(selectedMachine).then(
                (snapshot) => {
                    if (
                        snapshot.lastWeight === null &&
                        snapshot.lastSets === null &&
                        snapshot.recordSets === null
                    ) {
                        return
                    }

                    setTemporaryMachines((previous) =>
                        previous.map((item) =>
                            item.id === temporaryMachineId
                                ? {
                                      ...item,
                                      lastWeight: snapshot.lastWeight,
                                      lastSets: snapshot.lastSets,
                                      recordSets: snapshot.recordSets,
                                  }
                                : item,
                        ),
                    )
                },
            )
        },
        [],
    )

    const handleAddTemporaryMachine = useCallback(
        (selectedMachine: AddMachineOption) => {
            const alreadyInSession = sessionMachines.some((item) =>
                selectedMachine.kind === 'catalog'
                    ? item.catalogMachineId === selectedMachine.id
                    : item.id === selectedMachine.id,
            )
            if (alreadyInSession) return

            const temporaryMachine = createTemporaryMachine(selectedMachine)
            setTemporaryMachines((previous) => [...previous, temporaryMachine])
            setCurrentIdx(sessionMachines.length)
            hydrateTemporaryMachineHistory(temporaryMachine.id, selectedMachine)
        },
        [hydrateTemporaryMachineHistory, sessionMachines],
    )

    const handleReplaceMachine = useCallback(
        (targetMachineId: string, selectedMachine: AddMachineOption) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === targetMachineId,
            )
            if (
                selectedMachine.kind !== 'catalog' ||
                !targetMachine ||
                !targetMachine.substitutionGroup ||
                targetMachine.substitutionGroup !==
                    selectedMachine.substitutionGroup ||
                hasDraftValue(targetMachine, drafts[targetMachine.id])
            ) {
                return
            }

            const temporaryMachine = createTemporaryMachine(
                selectedMachine,
                targetMachine.isTemporary
                    ? targetMachine.replacesMachineId
                    : targetMachine.id,
            )

            if (targetMachine.isTemporary) {
                setTemporaryMachines((previous) =>
                    previous.map((item) =>
                        item.id === targetMachine.id ? temporaryMachine : item,
                    ),
                )
            } else {
                setTemporaryMachines((previous) => [
                    ...previous,
                    temporaryMachine,
                ])
                setRemovedMachineIds((previous) => [
                    ...previous,
                    targetMachine.id,
                ])
            }

            hydrateTemporaryMachineHistory(temporaryMachine.id, selectedMachine)
        },
        [drafts, hydrateTemporaryMachineHistory, sessionMachines],
    )

    const removeMachineById = useCallback(
        (targetMachineId: string) => {
            const targetMachine = sessionMachines.find(
                (m) => m.id === targetMachineId,
            )
            if (!targetMachine) return

            if (targetMachine.isTemporary) {
                setTemporaryMachines((previous) =>
                    previous.filter((item) => item.id !== targetMachine.id),
                )
            } else {
                setRemovedMachineIds((previous) => [
                    ...previous,
                    targetMachine.id,
                ])
            }
            setDrafts((previous) => {
                const remainingDrafts = { ...previous }
                delete remainingDrafts[targetMachine.id]
                return remainingDrafts
            })
        },
        [sessionMachines],
    )

    const handleRequestRemoveMachine = useCallback(
        (targetMachine: WorkoutMachine) => {
            openModal({
                title: translate('workout.removeMachine.title'),
                message: translate('workout.removeMachine.message', {
                    name: targetMachine.name,
                }),
                confirmLabel: translate('workout.removeMachine.confirm'),
                confirmVariant: 'danger',
                onConfirm: () => removeMachineById(targetMachine.id),
            })
        },
        [openModal, removeMachineById, translate],
    )

    const showSavedWorkoutModal = useCallback(
        (finalResults: WorkoutResult[]) => {
            openModal({
                title: translate('workout.saved.title'),
                message: translate('workout.saved.message', {
                    count: finalResults.length,
                    machineSuffix: finalResults.length > 1 ? 's' : '',
                    registeredSuffix: finalResults.length > 1 ? 's' : '',
                    elapsed: formatTime(elapsed),
                }),
                confirmLabel: translate('common.actions.close'),
                hideCancel: true,
                confirmVariant: 'accent',
                onConfirm: exitWorkoutScreen,
            })
        },
        [elapsed, exitWorkoutScreen, openModal, translate],
    )

    const showEmptyWorkoutModal = useCallback(() => {
        openModal({
            title: translate('workout.empty.title'),
            message: translate('workout.empty.message'),
            confirmLabel: translate('common.actions.close'),
            hideCancel: true,
            confirmVariant: 'accent',
            onConfirm: () => {
                void clearAndExitWorkout()
            },
        })
    }, [clearAndExitWorkout, openModal, translate])

    const showSaveErrorModal = useCallback(() => {
        openModal({
            title: translate('workout.error.title'),
            message: translate('workout.error.message'),
            confirmLabel: translate('common.actions.close'),
            hideCancel: true,
            confirmVariant: 'accent',
            onConfirm: () => {},
        })
    }, [openModal, translate])

    const finishWorkout = useCallback(
        async (finalResults: WorkoutResult[]) => {
            if (finalResults.length === 0) {
                showEmptyWorkoutModal()
                return
            }

            try {
                await saveWorkout(finalResults)
                await clearActiveWorkoutSession()
                showSavedWorkoutModal(finalResults)
            } catch {
                showSaveErrorModal()
            }
        },
        [
            saveWorkout,
            showEmptyWorkoutModal,
            showSavedWorkoutModal,
            showSaveErrorModal,
        ],
    )

    const handleFinish = useCallback(() => {
        const finalResults = buildResults()

        if (finalResults.length === 0 && hasAnyDrafts) {
            openModal({
                title: translate('workout.incomplete.title'),
                message: translate('workout.incomplete.message'),
                confirmLabel: translate('workout.incomplete.confirm'),
                confirmVariant: 'danger',
                onConfirm: () => {
                    void clearAndExitWorkout()
                },
            })
            return
        }

        if (pendingCount > 0 && finalResults.length > 0) {
            openModal({
                title: translate('workout.pending.title'),
                message: translate('workout.pending.message'),
                confirmLabel: translate('common.actions.finish'),
                confirmVariant: 'accent',
                onConfirm: () => {
                    void finishWorkout(finalResults)
                },
            })
            return
        }

        void finishWorkout(finalResults)
    }, [
        buildResults,
        clearAndExitWorkout,
        finishWorkout,
        hasAnyDrafts,
        openModal,
        pendingCount,
        translate,
    ])

    const handleQuit = useCallback(() => {
        openModal({
            title: translate('workout.quit.title'),
            message: translate('workout.quit.message'),
            confirmLabel: translate('workout.quit.confirm'),
            confirmVariant: 'danger',
            onConfirm: () => {
                void clearAndExitWorkout()
            },
        })
    }, [clearAndExitWorkout, openModal, translate])

    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (event) => {
            if (allowExitRef.current) return

            event.preventDefault()
            handleQuit()
        })

        const backSubscription = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                if (allowExitRef.current) return false

                handleQuit()
                return true
            },
        )

        return () => {
            unsubscribe()
            backSubscription.remove()
        }
    }, [handleQuit, navigation])

    useEffect(() => {
        let isCancelled = false

        const hydrateSession = async () => {
            celebratedMachineIdsRef.current.clear()
            setPrCelebration(null)

            if (!shouldResume) {
                setCurrentIdx(0)
                setDrafts({})
                setTemporaryMachines([])
                setRemovedMachineIds([])
                setStartedAt(Date.now())
                setRestStartedAt(null)
                setRestElapsed(0)
                setIsSessionReady(true)
                return
            }

            const session = await getActiveWorkoutSession()
            if (isCancelled) return

            if (session && session.workoutId === workoutId) {
                setCurrentIdx(session.currentIdx ?? 0)
                setDrafts(session.drafts)
                setTemporaryMachines(session.temporaryMachines)
                setRemovedMachineIds(session.removedMachineIds)
                setStartedAt(session.startedAt)
                setRestStartedAt(session.restStartedAt)
                setRestElapsed(0)

                session.temporaryMachines.forEach((temp) => {
                    if (temp.recordSets || temp.lastSets) return
                    hydrateTemporaryMachineHistory(temp.id, {
                        kind: temp.catalogMachineId ? 'catalog' : 'custom',
                        id: temp.catalogMachineId ?? temp.id,
                    })
                })
            } else {
                setCurrentIdx(0)
                setDrafts({})
                setTemporaryMachines([])
                setRemovedMachineIds([])
                setStartedAt(Date.now())
                setRestStartedAt(null)
                setRestElapsed(0)
            }

            setIsSessionReady(true)
        }

        void hydrateSession()

        return () => {
            isCancelled = true
        }
    }, [hydrateTemporaryMachineHistory, shouldResume, workoutId])

    useEffect(() => {
        if (!isSessionReady) return

        void saveActiveWorkoutSession({
            workoutId,
            currentIdx,
            drafts,
            temporaryMachines,
            removedMachineIds,
            startedAt,
            restStartedAt,
        })
    }, [
        currentIdx,
        drafts,
        isSessionReady,
        restStartedAt,
        removedMachineIds,
        startedAt,
        temporaryMachines,
        workoutId,
    ])

    useEffect(() => {
        if (sessionMachines.length === 0) {
            if (currentIdx !== 0) setCurrentIdx(0)
            return
        }
        if (currentIdx >= sessionMachines.length) {
            setCurrentIdx(sessionMachines.length - 1)
        }
    }, [currentIdx, sessionMachines.length])

    useEffect(() => {
        const syncTimers = () => {
            setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))

            if (!restStartedAt) {
                setRestElapsed(0)
                return
            }

            const nextRestElapsed = Math.floor(
                (Date.now() - restStartedAt) / 1000,
            )
            setRestElapsed(nextRestElapsed)
        }

        syncTimers()
        const interval = setInterval(syncTimers, 1000)

        return () => clearInterval(interval)
    }, [restStartedAt, startedAt])

    const hasRunningDuration = useMemo(
        () =>
            sessionMachines.some(
                (item) =>
                    item.trackingType === 'duration' &&
                    drafts[item.id]?.duration?.startedAt != null,
            ),
        [drafts, sessionMachines],
    )

    useEffect(() => {
        if (!hasRunningDuration) return

        setDurationNowMs(Date.now())
        const interval = setInterval(() => {
            setDurationNowMs(Date.now())
        }, 500)

        return () => clearInterval(interval)
    }, [hasRunningDuration])

    useEffect(() => {
        let isMounted = true
        void getRestIntervalSeconds().then((seconds) => {
            if (!isMounted) return
            setDefaultRestSeconds(seconds)
            setRestTargetSeconds(seconds)
        })
        return () => {
            isMounted = false
        }
    }, [])

    useFocusEffect(
        useCallback(() => {
            void refresh()
        }, [refresh]),
    )

    const kgUnit = translate('common.units.kg')

    const exercises = useMemo<WorkoutExerciseItem[]>(() => {
        return sessionMachines.map((item) => {
            const draft = getWorkoutDraft(drafts[item.id])

            const seriesFields: WorkoutSeriesField[] =
                item.trackingType === 'sets'
                    ? WORKOUT_SET_KEYS.map((key, index) => {
                          const sourceSet =
                              item.recordSets?.[index] ?? item.lastSets?.[index]
                          const weightPlaceholder =
                              item.requiresWeight &&
                              sourceSet?.weight &&
                              sourceSet.weight > 0
                                  ? sourceSet.weight.toString()
                                  : ''
                          const repsPlaceholder =
                              sourceSet?.reps && sourceSet.reps > 0
                                  ? sourceSet.reps.toString()
                                  : ''
                          const weightValue = draft.sets[key].weight
                          const repsValue = draft.sets[key].reps
                          const isConfirmed = draft.confirmed[key]

                          const effectiveWeight =
                              weightValue.trim() || weightPlaceholder
                          const effectiveReps =
                              repsValue.trim() || repsPlaceholder
                          const isWeightValid =
                              !item.requiresWeight ||
                              isValidWeightValue(effectiveWeight)
                          const isRepsValid = isValidRepsValue(effectiveReps)

                          return {
                              key,
                              index: index + 1,
                              label: `${index + 1}`,
                              previousLabel: formatPreviousSetLabel(
                                  item,
                                  index,
                                  kgUnit,
                              ),
                              requiresWeight: item.requiresWeight,
                              weightValue,
                              repsValue,
                              weightPlaceholder,
                              repsPlaceholder,
                              isConfirmed,
                              isLocked: false,
                              canConfirm: isWeightValid && isRepsValid,
                          }
                      })
                    : []

            let durationConfig: WorkoutDurationConfig | null = null
            if (item.trackingType === 'duration') {
                const elapsedSeconds = getDurationElapsedSeconds(
                    draft,
                    durationNowMs,
                )
                const savedRecordSeconds =
                    item.recordSets && item.recordSets.length > 0
                        ? getHistoryEntryDuration({ sets: item.recordSets })
                        : 0
                const isNewRecord =
                    savedRecordSeconds > 0 &&
                    elapsedSeconds > savedRecordSeconds

                durationConfig = {
                    trackingType: item.trackingType,
                    elapsedSeconds,
                    state:
                        draft.duration.startedAt !== null
                            ? 'running'
                            : draft.duration.accumulatedSeconds > 0
                              ? 'completed'
                              : 'idle',
                    recordDurationSeconds:
                        savedRecordSeconds > 0
                            ? Math.max(savedRecordSeconds, elapsedSeconds)
                            : null,
                    isNewRecord,
                }
            }

            return {
                machine: item,
                seriesFields,
                durationConfig,
                canReplace:
                    !!item.substitutionGroup && !hasDraftValue(item, draft),
                isComplete: isDraftComplete(item, draft),
            }
        })
    }, [drafts, durationNowMs, kgUnit, sessionMachines])

    const restRemainingSeconds = restStartedAt
        ? Math.max(0, restTargetSeconds - restElapsed)
        : 0

    const currentExercise = exercises[currentIdx] ?? null
    const canGoPrev = currentIdx > 0
    const canGoNext = currentIdx < exercises.length - 1
    const isLast = exercises.length > 0 && currentIdx === exercises.length - 1

    const handleSelectExercise = useCallback(
        (index: number) => {
            if (index < 0 || index >= exercises.length) return
            setCurrentIdx(index)
        },
        [exercises.length],
    )

    const handlePreviousExercise = useCallback(() => {
        setCurrentIdx((prev) => Math.max(0, prev - 1))
    }, [])

    const handleNextOrFinish = useCallback(() => {
        if (isLast) {
            handleFinish()
            return
        }
        setCurrentIdx((prev) => Math.min(exercises.length - 1, prev + 1))
    }, [exercises.length, handleFinish, isLast])

    return {
        exercises,
        currentExercise,
        currentIdx,
        canGoPrev,
        canGoNext,
        isLast,
        isLoading: !isSessionReady || isLoading,
        elapsed,
        totalVolume,
        totalConfirmedSets,
        completedCount,
        totalMachines: sessionMachines.length,
        restStartedAt,
        restTargetSeconds,
        restRemainingSeconds,
        modal,
        prCelebration,
        handleCloseModal: closeModal,
        handlePrCelebrationFinished,
        handleModalConfirm,
        handleQuit,
        handleFinish,
        handleSelectExercise,
        handlePreviousExercise,
        handleNextOrFinish,
        handleStartRestTimer: startRestTimer,
        handleSkipRestTimer: skipRestTimer,
        handleAdjustRestTimer: adjustRestTimer,
        handleAddTemporaryMachine,
        handleReplaceMachine,
        handleRequestRemoveMachine,
        sessionCatalogMachineIds: sessionMachines
            .map((item) => item.catalogMachineId)
            .filter((id): id is string => !!id),
        sessionUserMachineIds: sessionMachines
            .filter((item) => !item.catalogMachineId)
            .map((item) => item.id),
        handleUpdateDraftField: updateDraftField,
        handleToggleConfirmDraftField: toggleConfirmDraftField,
        handleFillFromPrevious: fillFromPrevious,
        handleDurationAction,
    }
}
