import { AddMachineOption } from '@/src/components/AddMachineModal/types'
import { useAuth } from '@/src/contexts/AuthContext'
import { useParty } from '@/src/contexts/PartyContext'
import { HistorySet } from '@/src/dtos/HistoryEntry'
import {
    FinishPartyExercisePayload,
    PartyLiveExerciseProgress,
    PartyLiveMemberState,
    PartySnapshot,
} from '@/src/dtos/Party'
import { useWorkoutMachines } from '@/src/hooks/useWorkoutMachines'
import { getMachineHistoryRecord } from '@/src/services/history'
import {
    DEFAULT_REST_INTERVAL_SECONDS,
    getRestIntervalSeconds,
} from '@/src/services/restTimerSettings'
import {
    getCachedWorkoutData,
    markWorkoutDataStale,
    reorderWorkoutMachines,
} from '@/src/services/workoutData'
import { reorderList } from '@/src/utils/reorderList'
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
import {
    cancelRestFinishedNotifications,
    clearAllWorkoutNotifications,
    stopRestAlarmVibration,
} from '@/src/services/workoutNotifications'
import { useSaveWorkout } from './hooks/useSaveWorkout'
import { useWorkoutNotifications } from './hooks/useWorkoutNotifications'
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

function buildPartyMachines(party: PartySnapshot): WorkoutMachine[] {
    return party.exercises.map((ex) => {
        const personalHistory = party.myHistoryByExercise?.[ex.exerciseKey]
        return {
            id: ex.exerciseKey,
            catalogMachineId: ex.catalogMachineId || undefined,
            name: ex.name,
            description: ex.description ?? '',
            instructions: ex.instructions ?? [],
            photo: ex.photo ?? '',
            images: ex.images ?? [],
            categoryKey: ex.categoryKey,
            substitutionGroup: ex.substitutionGroup || undefined,
            trackingType: ex.trackingType,
            requiresWeight: ex.requiresWeight,
            lastWeight: personalHistory?.lastWeight ?? null,
            lastSets: personalHistory?.lastSets ?? null,
            recordSets: personalHistory?.recordSets ?? null,
        }
    })
}

function hydrateDraftsFromPartyLiveState(
    liveState?: PartyLiveMemberState,
): WorkoutDraftMap {
    if (!liveState?.progressByExercise) return {}

    const map: WorkoutDraftMap = {}
    for (const [exerciseKey, progress] of Object.entries(
        liveState.progressByExercise,
    )) {
        const draft = getWorkoutDraft(undefined)
        if (progress.sets) {
            for (const set of progress.sets) {
                if (
                    set.key === 'set1' ||
                    set.key === 'set2' ||
                    set.key === 'set3'
                ) {
                    draft.sets[set.key] = {
                        weight: set.weight > 0 ? String(set.weight) : '',
                        reps: set.reps > 0 ? String(set.reps) : '',
                    }
                    draft.confirmed[set.key] = set.confirmed
                }
            }
        }
        if (progress.durationSeconds > 0) {
            draft.duration = {
                startedAt: null,
                accumulatedSeconds: progress.durationSeconds,
            }
        }
        map[exerciseKey] = draft
    }
    return map
}

function draftsToPartyProgress(
    machines: WorkoutMachine[],
    drafts: WorkoutDraftMap,
): Record<string, PartyLiveExerciseProgress> {
    const out: Record<string, PartyLiveExerciseProgress> = {}
    for (const machine of machines) {
        const draft = getWorkoutDraft(drafts[machine.id])
        if (machine.trackingType === 'duration') {
            if (draft.duration.accumulatedSeconds > 0) {
                out[machine.id] = {
                    durationSeconds: draft.duration.accumulatedSeconds,
                    isComplete: true,
                }
            }
            continue
        }

        const sets = WORKOUT_SET_KEYS.filter((key) => draft.confirmed[key]).map(
            (key) => {
                const rawSet = draft.sets[key]
                const weight = machine.requiresWeight
                    ? parseWeight(rawSet.weight)
                    : 0
                const reps = parseReps(rawSet.reps)
                return {
                    key,
                    weight: Number.isNaN(weight) ? 0 : weight,
                    reps: Number.isNaN(reps) ? 0 : reps,
                    confirmed: true,
                }
            },
        )
        if (sets.length > 0) {
            out[machine.id] = {
                sets,
                durationSeconds: 0,
                isComplete: sets.length >= WORKOUT_SET_KEYS.length,
            }
        }
    }
    return out
}

export function useWorkoutScreen(params: UseWorkoutScreenParams) {
    const { navigation, route } = params
    const workoutId = route.params.workoutId
    const partyId = route.params.partyId
    const isPartyMode = Boolean(partyId)
    const shouldResume = !!route.params.resume && !isPartyMode

    const { user } = useAuth()
    const {
        activeParty,
        isConnected: isPartyConnected,
        latestPrNotice,
        clearPrNotice,
        refreshActiveParty,
        finishPartyWorkout,
        leaveParty,
        emitExerciseSelected,
        emitSetLogged,
        emitSetUnconfirmed,
        emitDurationLogged,
        emitRestTimerUpdated,
        emitSyncState,
        syncLiveState,
    } = useParty()
    const partySnapshot =
        isPartyMode && activeParty?.id === partyId ? activeParty : null
    const [viewingUserId, setViewingUserId] = useState<number>(user?.id ?? 0)

    const { t: translate } = useI18n()
    const { machines, refresh, isLoading } = useWorkoutMachines(workoutId)
    const saveWorkout = useSaveWorkout()

    const [currentIdx, setCurrentIdx] = useState(0)
    const [drafts, setDrafts] = useState<WorkoutDraftMap>({})
    const [temporaryMachines, setTemporaryMachines] = useState<
        TemporaryWorkoutMachine[]
    >([])
    const [removedMachineIds, setRemovedMachineIds] = useState<string[]>([])
    const [machineOrder, setMachineOrder] = useState<string[]>([])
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
    const [isSessionReady, setIsSessionReady] = useState(
        !shouldResume && !isPartyMode,
    )
    const celebratedMachineIdsRef = useRef(new Set<string>())
    const celebrationSequenceRef = useRef(0)
    const allowExitRef = useRef(false)
    const hydratedPartyRef = useRef<string | null>(null)
    const prevPartyConnectedRef = useRef(false)
    const hasLocalPartyEditsRef = useRef(false)

    useEffect(() => {
        if (user?.id && viewingUserId === 0) {
            setViewingUserId(user.id)
        }
    }, [user?.id, viewingUserId])

    useEffect(() => {
        if (!isPartyMode || partySnapshot) return
        void refreshActiveParty()
    }, [isPartyMode, partySnapshot, refreshActiveParty])

    const partyMachines = useMemo<WorkoutMachine[]>(() => {
        if (!partySnapshot) return []
        return buildPartyMachines(partySnapshot)
    }, [partySnapshot])

    const sessionMachines = useMemo<WorkoutMachine[]>(() => {
        if (isPartyMode) {
            return partyMachines
        }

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
        const baseMachines = [...plannedMachines, ...addedMachines]

        if (machineOrder.length === 0) {
            return baseMachines
        }

        const byId = new Map(baseMachines.map((item) => [item.id, item]))
        const ordered = machineOrder
            .map((id) => byId.get(id))
            .filter((item): item is WorkoutMachine => Boolean(item))
        const seen = new Set(ordered.map((item) => item.id))
        const remaining = baseMachines.filter((item) => !seen.has(item.id))

        return [...ordered, ...remaining]
    }, [
        isPartyMode,
        machineOrder,
        machines,
        partyMachines,
        removedMachineIds,
        temporaryMachines,
    ])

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
        void clearAllWorkoutNotifications()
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
        stopRestAlarmVibration()
        void cancelRestFinishedNotifications()
        const now = Date.now()
        setRestTargetSeconds(defaultRestSeconds)
        setRestStartedAt(now)
        setRestElapsed(0)
        if (isPartyMode) {
            emitRestTimerUpdated(now + defaultRestSeconds * 1000)
        }
    }, [defaultRestSeconds, emitRestTimerUpdated, isPartyMode])

    const skipRestTimer = useCallback(() => {
        stopRestAlarmVibration()
        void cancelRestFinishedNotifications()
        setRestStartedAt(null)
        setRestElapsed(0)
        if (isPartyMode) {
            emitRestTimerUpdated(null)
        }
    }, [emitRestTimerUpdated, isPartyMode])

    const adjustRestTimer = useCallback(
        (deltaSeconds: number) => {
            if (
                deltaSeconds > 0 &&
                restStartedAt !== null &&
                restElapsed >= restTargetSeconds
            ) {
                const now = Date.now()
                stopRestAlarmVibration()
                void cancelRestFinishedNotifications()
                setRestStartedAt(now)
                setRestElapsed(0)
                setRestTargetSeconds(deltaSeconds)
                if (isPartyMode) {
                    emitRestTimerUpdated(now + deltaSeconds * 1000)
                }
                return
            }

            setRestTargetSeconds((prev) => {
                const next = Math.max(15, prev + deltaSeconds)
                if (isPartyMode && restStartedAt) {
                    emitRestTimerUpdated(restStartedAt + next * 1000)
                }
                return next
            })
        },
        [
            emitRestTimerUpdated,
            isPartyMode,
            restElapsed,
            restStartedAt,
            restTargetSeconds,
        ],
    )

    const syncPartyDraftsFallback = useCallback(
        (
            nextDrafts: WorkoutDraftMap,
            exerciseIndex: number,
            restEndsAtOverride?: number | null,
        ) => {
            if (!isPartyMode || sessionMachines.length === 0) return
            const clampedIdx = Math.max(
                0,
                Math.min(exerciseIndex, sessionMachines.length - 1),
            )
            const currentMachine = sessionMachines[clampedIdx]
            if (!currentMachine) return

            const resolvedRestEndsAt =
                restEndsAtOverride !== undefined
                    ? restEndsAtOverride
                    : restStartedAt
                      ? restStartedAt + restTargetSeconds * 1000
                      : null

            void syncLiveState({
                currentExerciseKey: currentMachine.id,
                currentExerciseIndex: clampedIdx,
                restEndsAt: resolvedRestEndsAt,
                progressByExercise: draftsToPartyProgress(
                    sessionMachines,
                    nextDrafts,
                ),
            })
        },
        [
            isPartyMode,
            restStartedAt,
            restTargetSeconds,
            sessionMachines,
            syncLiveState,
        ],
    )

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

            const currentMachineDraft = getWorkoutDraft(drafts[machineId])
            const wasConfirmed = currentMachineDraft.confirmed[field]
            const updatedMachineDraft = {
                ...currentMachineDraft,
                sets: {
                    ...currentMachineDraft.sets,
                    [field]: {
                        ...currentMachineDraft.sets[field],
                        [draftField]: value,
                    },
                },
                confirmed: {
                    ...currentMachineDraft.confirmed,
                    [field]: false,
                },
            }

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

            if (isPartyMode && wasConfirmed) {
                hasLocalPartyEditsRef.current = true
                if (!emitSetUnconfirmed(machineId, field)) {
                    syncPartyDraftsFallback(
                        { ...drafts, [machineId]: updatedMachineDraft },
                        currentIdx,
                    )
                }
            }
        },
        [
            currentIdx,
            drafts,
            emitSetUnconfirmed,
            isPartyMode,
            sessionMachines,
            syncPartyDraftsFallback,
        ],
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
                const updatedMachineDraft = {
                    ...machineDraft,
                    confirmed: {
                        ...machineDraft.confirmed,
                        [field]: false,
                    },
                }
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
                if (isPartyMode) {
                    hasLocalPartyEditsRef.current = true
                    if (!emitSetUnconfirmed(machineId, field)) {
                        syncPartyDraftsFallback(
                            { ...drafts, [machineId]: updatedMachineDraft },
                            currentIdx,
                        )
                    }
                }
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
            const updatedMachineDraft = {
                ...machineDraft,
                sets: {
                    ...machineDraft.sets,
                    [field]: normalizedSet,
                },
                confirmed: {
                    ...machineDraft.confirmed,
                    [field]: true,
                },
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

            let hitNewPr = false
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
                    hitNewPr = true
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

            if (isPartyMode) {
                hasLocalPartyEditsRef.current = true
                const sent = emitSetLogged({
                    exerciseKey: machineId,
                    setKey: field,
                    weight: targetMachine.requiresWeight
                        ? parseWeight(resolvedWeight)
                        : 0,
                    reps: parseReps(resolvedReps),
                    isPr: hitNewPr,
                })
                if (!sent) {
                    syncPartyDraftsFallback(
                        { ...drafts, [machineId]: updatedMachineDraft },
                        currentIdx,
                        Date.now() + defaultRestSeconds * 1000,
                    )
                }
            }

            startRestTimer()
        },
        [
            currentIdx,
            defaultRestSeconds,
            drafts,
            emitSetLogged,
            emitSetUnconfirmed,
            isPartyMode,
            sessionMachines,
            startRestTimer,
            syncPartyDraftsFallback,
        ],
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
                if (isPartyMode) {
                    const elapsedSeconds = getDurationElapsedSeconds(draft, now)
                    hasLocalPartyEditsRef.current = true
                    if (!emitDurationLogged(machineId, elapsedSeconds)) {
                        syncPartyDraftsFallback(
                            {
                                ...drafts,
                                [machineId]: {
                                    ...draft,
                                    duration: {
                                        startedAt: null,
                                        accumulatedSeconds: elapsedSeconds,
                                    },
                                },
                            },
                            currentIdx,
                            Date.now() + defaultRestSeconds * 1000,
                        )
                    }
                }
                startRestTimer()
                return
            }

            skipRestTimer()
        },
        [
            currentIdx,
            defaultRestSeconds,
            drafts,
            emitDurationLogged,
            isPartyMode,
            sessionMachines,
            skipRestTimer,
            startRestTimer,
            syncPartyDraftsFallback,
        ],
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
            setMachineOrder((previous) =>
                previous.length > 0
                    ? [...previous, temporaryMachine.id]
                    : previous,
            )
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

            setMachineOrder((previous) =>
                previous.length > 0
                    ? previous.map((id) =>
                          id === targetMachine.id ? temporaryMachine.id : id,
                      )
                    : previous,
            )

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
            setMachineOrder((previous) =>
                previous.filter((id) => id !== targetMachine.id),
            )
        },
        [sessionMachines],
    )

    const handleReorderMachines = useCallback(
        (fromIndex: number, toIndex: number) => {
            if (isPartyMode || fromIndex === toIndex) return

            const activeMachineId = sessionMachines[currentIdx]?.id
            const nextMachines = reorderList(
                sessionMachines,
                fromIndex,
                toIndex,
            )
            if (nextMachines === sessionMachines) return

            setMachineOrder(nextMachines.map((item) => item.id))

            if (activeMachineId) {
                const nextActiveIdx = nextMachines.findIndex(
                    (item) => item.id === activeMachineId,
                )
                if (nextActiveIdx >= 0) {
                    setCurrentIdx(nextActiveIdx)
                }
            }

            if (workoutId > 0 && machines.length > 1) {
                const plannedIdSet = new Set(machines.map((item) => item.id))
                const orderedPlannedIds: string[] = []
                const seenPlanned = new Set<string>()

                for (const item of nextMachines) {
                    const plannedId = item.isTemporary
                        ? item.replacesMachineId
                        : item.id
                    if (
                        plannedId &&
                        plannedIdSet.has(plannedId) &&
                        !seenPlanned.has(plannedId)
                    ) {
                        seenPlanned.add(plannedId)
                        orderedPlannedIds.push(plannedId)
                    }
                }

                for (const plannedMachine of machines) {
                    if (!seenPlanned.has(plannedMachine.id)) {
                        seenPlanned.add(plannedMachine.id)
                        orderedPlannedIds.push(plannedMachine.id)
                    }
                }

                if (orderedPlannedIds.length === machines.length) {
                    void reorderWorkoutMachines(
                        workoutId,
                        orderedPlannedIds,
                    ).catch(() => {})
                }
            }
        },
        [currentIdx, isPartyMode, machines, sessionMachines, workoutId],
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
            if (isPartyMode && partyId) {
                try {
                    const partyResults: FinishPartyExercisePayload[] =
                        sessionMachines
                            .map((machine) => {
                                if (
                                    !isDraftComplete(
                                        machine,
                                        drafts[machine.id],
                                    )
                                ) {
                                    return null
                                }
                                const draft = getWorkoutDraft(
                                    drafts[machine.id],
                                )
                                if (machine.trackingType === 'duration') {
                                    return {
                                        exerciseKey: machine.id,
                                        sets: [
                                            {
                                                weight: 0,
                                                reps: 0,
                                                durationSeconds:
                                                    draft.duration
                                                        .accumulatedSeconds,
                                            },
                                        ],
                                    }
                                }
                                return {
                                    exerciseKey: machine.id,
                                    sets: WORKOUT_SET_KEYS.map((key) => ({
                                        weight: machine.requiresWeight
                                            ? parseWeight(
                                                  draft.sets[key].weight,
                                              )
                                            : 0,
                                        reps: parseReps(draft.sets[key].reps),
                                        durationSeconds: 0,
                                    })),
                                }
                            })
                            .filter(
                                (item): item is FinishPartyExercisePayload =>
                                    item !== null,
                            )

                    await finishPartyWorkout({
                        durationSeconds: elapsed,
                        results: partyResults,
                    })
                    markWorkoutDataStale()
                    allowExitRef.current = true
                    navigation.replace('PartySummary', { partyId })
                } catch {
                    showSaveErrorModal()
                }
                return
            }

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
            drafts,
            elapsed,
            finishPartyWorkout,
            isPartyMode,
            navigation,
            partyId,
            saveWorkout,
            sessionMachines,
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
        if (isPartyMode) {
            openModal({
                title: translate('party.leaveConfirm.title'),
                message: translate('party.leaveConfirm.message'),
                confirmLabel: translate('party.leaveConfirm.confirm'),
                confirmVariant: 'danger',
                onConfirm: () => {
                    void leaveParty()
                        .catch(() => {})
                        .finally(() => {
                            exitWorkoutScreen()
                        })
                },
            })
            return
        }

        openModal({
            title: translate('workout.quit.title'),
            message: translate('workout.quit.message'),
            confirmLabel: translate('workout.quit.confirm'),
            confirmVariant: 'danger',
            onConfirm: () => {
                void clearAndExitWorkout()
            },
        })
    }, [
        clearAndExitWorkout,
        exitWorkoutScreen,
        isPartyMode,
        leaveParty,
        openModal,
        translate,
    ])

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

    // Hydrate party workout session from server liveState
    useEffect(() => {
        if (!isPartyMode || !partySnapshot || !user) return
        if (hydratedPartyRef.current === partySnapshot.id) return

        hydratedPartyRef.current = partySnapshot.id
        const myMember = partySnapshot.members.find(
            (member) => member.userId === user.id,
        )
        const liveState = myMember?.liveState

        setDrafts(hydrateDraftsFromPartyLiveState(liveState))
        setCurrentIdx(liveState?.currentExerciseIndex ?? 0)
        setStartedAt(
            liveState?.startedAt && liveState.startedAt > 0
                ? liveState.startedAt
                : partySnapshot.startedAt
                  ? new Date(partySnapshot.startedAt).getTime()
                  : Date.now(),
        )
        setRestStartedAt(null)
        setRestElapsed(0)
        setIsSessionReady(true)
    }, [isPartyMode, partySnapshot, user])

    // Sync local drafts when WS reconnects in party mode
    useEffect(() => {
        if (!isPartyMode || !isSessionReady) return
        const wasConnected = prevPartyConnectedRef.current
        prevPartyConnectedRef.current = isPartyConnected

        if (
            !wasConnected &&
            isPartyConnected &&
            hasLocalPartyEditsRef.current &&
            sessionMachines.length > 0
        ) {
            const currentMachine = sessionMachines[currentIdx]
            if (currentMachine) {
                emitSyncState({
                    currentExerciseKey: currentMachine.id,
                    currentExerciseIndex: currentIdx,
                    restEndsAt: restStartedAt
                        ? restStartedAt + restTargetSeconds * 1000
                        : null,
                    progressByExercise: draftsToPartyProgress(
                        sessionMachines,
                        drafts,
                    ),
                })
            }
        }
    }, [
        currentIdx,
        drafts,
        emitSyncState,
        isPartyConnected,
        isPartyMode,
        isSessionReady,
        restStartedAt,
        restTargetSeconds,
        sessionMachines,
    ])

    useEffect(() => {
        if (isPartyMode) return

        let isCancelled = false

        const hydrateSession = async () => {
            celebratedMachineIdsRef.current.clear()
            setPrCelebration(null)

            if (!shouldResume) {
                setCurrentIdx(0)
                setDrafts({})
                setTemporaryMachines([])
                setRemovedMachineIds([])
                setMachineOrder([])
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
                setMachineOrder(session.machineOrder ?? [])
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
                setMachineOrder([])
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
    }, [hydrateTemporaryMachineHistory, isPartyMode, shouldResume, workoutId])

    useEffect(() => {
        if (!isSessionReady || isPartyMode) return

        void saveActiveWorkoutSession({
            workoutId,
            currentIdx,
            drafts,
            temporaryMachines,
            removedMachineIds,
            machineOrder,
            startedAt,
            restStartedAt,
        })
    }, [
        currentIdx,
        drafts,
        isPartyMode,
        isSessionReady,
        machineOrder,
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

    useWorkoutNotifications({
        workoutId,
        partyId,
        currentExerciseName: currentExercise?.machine.name,
        workoutStartedAt: startedAt,
        restStartedAt,
        restTargetSeconds,
        restRemainingSeconds,
        onRestAcknowledgedFromNotification: skipRestTimer,
    })

    const handleSelectExercise = useCallback(
        (index: number) => {
            if (index < 0 || index >= exercises.length) return
            setCurrentIdx(index)
            if (isPartyMode && exercises[index]) {
                hasLocalPartyEditsRef.current = true
                if (!emitExerciseSelected(exercises[index].machine.id, index)) {
                    syncPartyDraftsFallback(drafts, index)
                }
            }
        },
        [
            drafts,
            emitExerciseSelected,
            exercises,
            isPartyMode,
            syncPartyDraftsFallback,
        ],
    )

    const handlePreviousExercise = useCallback(() => {
        const next = Math.max(0, currentIdx - 1)
        setCurrentIdx(next)
        if (isPartyMode && exercises[next]) {
            hasLocalPartyEditsRef.current = true
            if (!emitExerciseSelected(exercises[next].machine.id, next)) {
                syncPartyDraftsFallback(drafts, next)
            }
        }
    }, [
        currentIdx,
        drafts,
        emitExerciseSelected,
        exercises,
        isPartyMode,
        syncPartyDraftsFallback,
    ])

    const handleNextOrFinish = useCallback(() => {
        if (isLast) {
            handleFinish()
            return
        }
        const next = Math.min(exercises.length - 1, currentIdx + 1)
        setCurrentIdx(next)
        if (isPartyMode && exercises[next]) {
            hasLocalPartyEditsRef.current = true
            if (!emitExerciseSelected(exercises[next].machine.id, next)) {
                syncPartyDraftsFallback(drafts, next)
            }
        }
    }, [
        currentIdx,
        drafts,
        emitExerciseSelected,
        exercises,
        handleFinish,
        isLast,
        isPartyMode,
        syncPartyDraftsFallback,
    ])

    const handleSelectPartyMember = useCallback(
        (targetUserId: number) => {
            setViewingUserId(targetUserId)
            if (isPartyMode && user && targetUserId !== user.id) {
                void refreshActiveParty()
            }
        },
        [isPartyMode, refreshActiveParty, user],
    )

    const viewingMember = useMemo(() => {
        if (!partySnapshot || !user || viewingUserId === user.id) return null
        return (
            partySnapshot.members.find(
                (member) => member.userId === viewingUserId,
            ) ?? null
        )
    }, [partySnapshot, user, viewingUserId])

    // If the friend we were viewing left the party, return cleanly to own workout
    useEffect(() => {
        if (
            isPartyMode &&
            user?.id &&
            viewingUserId !== user.id &&
            partySnapshot &&
            !viewingMember
        ) {
            setViewingUserId(user.id)
        }
    }, [isPartyMode, partySnapshot, user?.id, viewingMember, viewingUserId])

    return {
        exercises,
        currentExercise,
        currentIdx,
        canGoPrev,
        canGoNext,
        isLast,
        isLoading: isPartyMode
            ? !isSessionReady || !partySnapshot
            : !isSessionReady || isLoading,
        isPartyMode,
        partySnapshot,
        isPartyConnected,
        currentUserId: user?.id ?? 0,
        viewingUserId,
        viewingMember,
        latestPrNotice,
        clearPrNotice,
        handleSelectPartyMember,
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
        handleReorderMachines,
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
