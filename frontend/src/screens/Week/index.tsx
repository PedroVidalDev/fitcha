import { PartyInviteBanner } from '@/src/components/PartyInviteBanner'
import { SelectPartyWorkoutModal } from '@/src/components/SelectPartyWorkoutModal'
import { useParty } from '@/src/contexts/PartyContext'
import { PartyInvite, PartySnapshot } from '@/src/dtos/Party'
import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'
import { useWorkouts, WorkoutWithMachines } from '@/src/hooks/useWorkouts'
import { MainTabParamList, RootStackParamList } from '@/src/router/types'
import { computeEdgeAutoScrollStep } from '@/src/utils/reorderList'
import {
    buildWorkoutFolderTree,
    getWorkoutFolderPathLabel,
} from '@/src/utils/workoutFolders'
import { Ionicons } from '@expo/vector-icons'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import {
    CompositeNavigationProp,
    useFocusEffect,
    useNavigation,
} from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
    Alert,
    Animated,
    Platform,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { AIWizard } from '../../components/AIWizard'
import { WizardData } from '../../components/AIWizard/types'
import { ConfirmModal } from '../../components/ConfirmModal'
import { CreditPurchaseModal } from '../../components/CreditPurchaseModal'
import { WorkoutFormModal } from '../../components/WorkoutFormModal'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useCreditCheckout } from '../../hooks/useCreditCheckout'
import { generateAIWorkout } from '../../services/aiWorkout'
import { EmptyWorkout } from './components/EmptyWorkout'
import { JoinPartyCodeModal } from './components/JoinPartyCodeModal'
import { PartyEntryCard } from './components/PartyEntryCard'
import { Workout } from './components/Workout'
import { WorkoutFolderFormModal } from './components/WorkoutFolderFormModal'
import { WorkoutFolderSection } from './components/WorkoutFolderSection'

type WeekNavigation = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Week'>,
    NativeStackNavigationProp<RootStackParamList>
>

type WorkoutDropTarget =
    | { kind: 'folder'; folderId: number }
    | { kind: 'ungrouped' }

type LayoutRange = {
    start: number
    end: number
}

type SubfolderRelativeLayout = {
    parentId: number
    y: number
    height: number
}

type FolderModalState =
    | { mode: 'create'; parentFolderId: number | null }
    | { mode: 'edit'; folder: WorkoutFolder }

function isSameDropTarget(
    a: WorkoutDropTarget | null,
    b: WorkoutDropTarget | null,
) {
    if (a === b) return true
    if (!a || !b || a.kind !== b.kind) return false
    if (a.kind === 'folder' && b.kind === 'folder') {
        return a.folderId === b.folderId
    }
    return true
}

export default function WeekScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user, setCredits } = useAuth()
    const navigation = useNavigation<WeekNavigation>()
    const {
        workouts,
        folders,
        createWorkout,
        updateWorkout,
        setWorkoutFolderOptimistic,
        createFolder,
        updateFolder,
        deleteFolder,
        refresh,
    } = useWorkouts()
    const {
        activeParty,
        pendingInvites,
        refreshActiveParty,
        refreshPendingInvites,
        createParty,
        joinParty,
        joinPartyByCode,
        declineInvite,
    } = useParty()
    const {
        payment,
        creditQuantity,
        documentNumber,
        step,
        isModalVisible,
        isLoading,
        isCreatingCheckout,
        isRefreshingStatus,
        errorMessage,
        setCreditQuantity,
        setDocumentNumber,
        openModal,
        closeModal,
        goToDocumentStep,
        goBackStep,
        generateCheckout,
        refreshStatus,
    } = useCreditCheckout()

    const [wizardVisible, setWizardVisible] = useState(false)
    const [successVisible, setSuccessVisible] = useState(false)
    const [isCreateModalVisible, setIsCreateModalVisible] = useState(false)
    const [createTargetFolderId, setCreateTargetFolderId] = useState<
        number | null
    >(null)
    const [folderModalState, setFolderModalState] =
        useState<FolderModalState | null>(null)
    const [deleteFolderTarget, setDeleteFolderTarget] =
        useState<WorkoutFolder | null>(null)
    const [isDeletingFolder, setIsDeletingFolder] = useState(false)
    const [expandedFolderIds, setExpandedFolderIds] = useState<
        Record<number, boolean>
    >({})
    const [draggedWorkout, setDraggedWorkout] =
        useState<WorkoutWithMachines | null>(null)
    const [hoveredDropTarget, setHoveredDropTarget] =
        useState<WorkoutDropTarget | null>(null)
    const [isPartyWorkoutModalVisible, setIsPartyWorkoutModalVisible] =
        useState(false)
    const [isCreatingParty, setIsCreatingParty] = useState(false)
    const [partyCreateError, setPartyCreateError] = useState<string | null>(
        null,
    )
    const [isJoinCodeModalVisible, setIsJoinCodeModalVisible] = useState(false)
    const [isJoiningByCode, setIsJoiningByCode] = useState(false)
    const [joinCodeError, setJoinCodeError] = useState<string | null>(null)
    const [busyInviteId, setBusyInviteId] = useState<string | null>(null)

    const rootViewRef = useRef<View>(null)
    const scrollViewRef = useRef<ScrollView>(null)
    const rootTopYRef = useRef(0)
    const scrollOffsetRef = useRef(0)
    const viewportHeightRef = useRef(0)
    const contentHeightRef = useRef(0)
    const folderBoundsRef = useRef<Record<number, LayoutRange>>({})
    const folderBodyOffsetRef = useRef<Record<number, number>>({})
    const subfolderRelBoundsRef = useRef<
        Record<number, SubfolderRelativeLayout>
    >({})
    const ungroupedBoundsRef = useRef<LayoutRange | null>(null)
    const draggedWorkoutRef = useRef<WorkoutWithMachines | null>(null)
    const hoveredDropTargetRef = useRef<WorkoutDropTarget | null>(null)
    const lastAbsoluteYRef = useRef(0)
    const autoScrollRafRef = useRef<number | null>(null)
    const floatingYAnim = useRef(new Animated.Value(0)).current
    const expandedFolderIdsRef = useRef(expandedFolderIds)

    const { rootFolders, subfoldersByParentId, folderById } = useMemo(
        () => buildWorkoutFolderTree(folders),
        [folders],
    )
    const rootFoldersRef = useRef(rootFolders)
    const subfoldersByParentIdRef = useRef(subfoldersByParentId)

    useEffect(() => {
        rootFoldersRef.current = rootFolders
        subfoldersByParentIdRef.current = subfoldersByParentId
    }, [rootFolders, subfoldersByParentId])

    useEffect(() => {
        expandedFolderIdsRef.current = expandedFolderIds
    }, [expandedFolderIds])

    const stopAutoScroll = useCallback(() => {
        if (autoScrollRafRef.current !== null) {
            cancelAnimationFrame(autoScrollRafRef.current)
            autoScrollRafRef.current = null
        }
    }, [])

    useEffect(() => stopAutoScroll, [stopAutoScroll])

    useFocusEffect(
        useCallback(() => {
            refresh()
            if (user) {
                void refreshActiveParty()
                void refreshPendingInvites()
            }
        }, [refresh, refreshActiveParty, refreshPendingInvites, user]),
    )

    const { workoutsByFolder, ungroupedWorkouts } = useMemo(() => {
        const folderIdSet = new Set(folders.map((folder) => folder.id))
        const grouped: Record<number, typeof workouts> = {}
        const ungrouped: typeof workouts = []

        for (const workout of workouts) {
            if (workout.folderId && folderIdSet.has(workout.folderId)) {
                if (!grouped[workout.folderId]) {
                    grouped[workout.folderId] = []
                }
                grouped[workout.folderId].push(workout)
            } else {
                ungrouped.push(workout)
            }
        }

        return { workoutsByFolder: grouped, ungroupedWorkouts: ungrouped }
    }, [folders, workouts])

    const toggleFolderExpanded = useCallback((folderId: number) => {
        setExpandedFolderIds((previous) => ({
            ...previous,
            [folderId]: !previous[folderId],
        }))
    }, [])

    const resolveDropTarget = useCallback(
        (absoluteY: number): WorkoutDropTarget | null => {
            const viewportY = absoluteY - rootTopYRef.current
            const contentY = viewportY + scrollOffsetRef.current

            for (const rootFolder of rootFoldersRef.current) {
                if (!expandedFolderIdsRef.current[rootFolder.id]) continue
                const rootBounds = folderBoundsRef.current[rootFolder.id]
                const bodyOffset = folderBodyOffsetRef.current[rootFolder.id]
                if (!rootBounds || bodyOffset === undefined) continue

                const children =
                    subfoldersByParentIdRef.current[rootFolder.id] ?? []
                for (const sub of children) {
                    const rel = subfolderRelBoundsRef.current[sub.id]
                    if (!rel || rel.parentId !== rootFolder.id) continue
                    const start = rootBounds.start + bodyOffset + rel.y
                    const end = start + rel.height
                    if (contentY >= start && contentY <= end) {
                        return { kind: 'folder', folderId: sub.id }
                    }
                }
            }

            let lastFolderEnd = -1
            for (const rootFolder of rootFoldersRef.current) {
                const bounds = folderBoundsRef.current[rootFolder.id]
                if (!bounds) continue
                if (bounds.end > lastFolderEnd) {
                    lastFolderEnd = bounds.end
                }
                if (contentY >= bounds.start && contentY <= bounds.end) {
                    return { kind: 'folder', folderId: rootFolder.id }
                }
            }

            const ungroupedBounds = ungroupedBoundsRef.current
            if (
                ungroupedBounds &&
                contentY >= ungroupedBounds.start &&
                contentY <= ungroupedBounds.end
            ) {
                return { kind: 'ungrouped' }
            }

            if (lastFolderEnd > 0 && contentY > lastFolderEnd) {
                return { kind: 'ungrouped' }
            }

            return null
        },
        [],
    )

    const updateHoveredTarget = useCallback(
        (absoluteY: number) => {
            const viewportY = absoluteY - rootTopYRef.current
            floatingYAnim.setValue(
                Math.max(
                    8,
                    Math.min(
                        Math.max(8, viewportHeightRef.current - 76),
                        viewportY - 34,
                    ),
                ),
            )

            const nextTarget = resolveDropTarget(absoluteY)
            if (!isSameDropTarget(nextTarget, hoveredDropTargetRef.current)) {
                if (nextTarget) {
                    void Haptics.selectionAsync().catch(() => {})
                }
                hoveredDropTargetRef.current = nextTarget
                setHoveredDropTarget(nextTarget)
            }
        },
        [floatingYAnim, resolveDropTarget],
    )

    const startAutoScrollLoop = useCallback(() => {
        stopAutoScroll()

        const tick = () => {
            if (!draggedWorkoutRef.current) {
                autoScrollRafRef.current = null
                return
            }

            const viewportY = lastAbsoluteYRef.current - rootTopYRef.current
            const step = computeEdgeAutoScrollStep(
                viewportY,
                viewportHeightRef.current,
                scrollOffsetRef.current,
                contentHeightRef.current,
                68,
                10,
            )

            if (step !== 0) {
                const maxScroll = Math.max(
                    0,
                    contentHeightRef.current - viewportHeightRef.current,
                )
                const nextOffset = Math.min(
                    maxScroll,
                    Math.max(0, scrollOffsetRef.current + step),
                )
                if (nextOffset !== scrollOffsetRef.current) {
                    scrollOffsetRef.current = nextOffset
                    scrollViewRef.current?.scrollTo({
                        y: nextOffset,
                        animated: false,
                    })
                    updateHoveredTarget(lastAbsoluteYRef.current)
                }
            }

            autoScrollRafRef.current = requestAnimationFrame(tick)
        }

        autoScrollRafRef.current = requestAnimationFrame(tick)
    }, [stopAutoScroll, updateHoveredTarget])

    const handleDragWorkoutStart = useCallback(
        (workout: WorkoutWithMachines, absoluteY: number) => {
            lastAbsoluteYRef.current = absoluteY
            draggedWorkoutRef.current = workout
            setDraggedWorkout(workout)

            rootViewRef.current?.measureInWindow((_x, y) => {
                if (typeof y === 'number' && Number.isFinite(y)) {
                    rootTopYRef.current = y
                }
                updateHoveredTarget(lastAbsoluteYRef.current)
            })

            updateHoveredTarget(absoluteY)
            startAutoScrollLoop()
        },
        [startAutoScrollLoop, updateHoveredTarget],
    )

    const handleDragWorkoutMove = useCallback(
        (absoluteY: number) => {
            if (!draggedWorkoutRef.current) return
            lastAbsoluteYRef.current = absoluteY
            updateHoveredTarget(absoluteY)
        },
        [updateHoveredTarget],
    )

    const handleDragWorkoutEnd = useCallback(() => {
        stopAutoScroll()
        const movingWorkout = draggedWorkoutRef.current
        const dropTarget = hoveredDropTargetRef.current

        draggedWorkoutRef.current = null
        hoveredDropTargetRef.current = null
        setDraggedWorkout(null)
        setHoveredDropTarget(null)

        if (!movingWorkout || !dropTarget) return

        const currentFolderId = movingWorkout.folderId ?? null
        const targetFolderId =
            dropTarget.kind === 'folder' ? dropTarget.folderId : null

        if (currentFolderId === targetFolderId) return

        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => {},
        )
        setWorkoutFolderOptimistic(movingWorkout.id, targetFolderId)

        void updateWorkout(
            movingWorkout.id,
            undefined,
            undefined,
            targetFolderId,
        ).catch((error) => {
            void refresh()
            Alert.alert(
                translate('week.routinesHeading'),
                error instanceof Error
                    ? error.message
                    : translate('services.workouts.updateError'),
            )
        })
    }, [
        refresh,
        setWorkoutFolderOptimistic,
        stopAutoScroll,
        translate,
        updateWorkout,
    ])

    const handleOpenCreateWorkout = useCallback((folderId: number | null) => {
        setCreateTargetFolderId(folderId)
        setIsCreateModalVisible(true)
    }, [])

    const handleConfirmDeleteFolder = useCallback(async () => {
        if (!deleteFolderTarget || isDeletingFolder) return
        setIsDeletingFolder(true)
        try {
            await deleteFolder(deleteFolderTarget.id)
            setDeleteFolderTarget(null)
        } catch (error) {
            setDeleteFolderTarget(null)
            Alert.alert(
                translate('week.folder.deleteTitle'),
                error instanceof Error
                    ? error.message
                    : translate('services.workouts.folderDeleteError'),
            )
        } finally {
            setIsDeletingFolder(false)
        }
    }, [deleteFolder, deleteFolderTarget, isDeletingFolder, translate])

    const navigateToParty = useCallback(
        (party: PartySnapshot) => {
            if (party.status === 'active') {
                navigation.navigate('Workout', {
                    workoutId: party.hostWorkoutId ?? 0,
                    partyId: party.id,
                })
                return
            }
            navigation.navigate('PartyLobby', { partyId: party.id })
        },
        [navigation],
    )

    const handleCreatePartyWithWorkout = useCallback(
        async (workoutId: number) => {
            if (isCreatingParty) return
            setPartyCreateError(null)
            setIsCreatingParty(true)
            try {
                const party = await createParty(workoutId)
                setIsPartyWorkoutModalVisible(false)
                navigateToParty(party)
            } catch (error) {
                setPartyCreateError(
                    error instanceof Error
                        ? error.message
                        : translate('party.errors.create'),
                )
            } finally {
                setIsCreatingParty(false)
            }
        },
        [createParty, isCreatingParty, navigateToParty, translate],
    )

    const handleJoinByCode = useCallback(
        async (code: string) => {
            if (isJoiningByCode) return
            setJoinCodeError(null)
            setIsJoiningByCode(true)
            try {
                const party = await joinPartyByCode(code)
                setIsJoinCodeModalVisible(false)
                navigateToParty(party)
            } catch (error) {
                setJoinCodeError(
                    error instanceof Error
                        ? error.message
                        : translate('party.errors.join'),
                )
            } finally {
                setIsJoiningByCode(false)
            }
        },
        [isJoiningByCode, joinPartyByCode, navigateToParty, translate],
    )

    const handleAcceptInvite = useCallback(
        async (invite: PartyInvite) => {
            if (busyInviteId) return
            setBusyInviteId(invite.id)
            try {
                const party = await joinParty(invite.partyId)
                navigateToParty(party)
            } catch (error) {
                Alert.alert(
                    translate('party.title'),
                    error instanceof Error
                        ? error.message
                        : translate('party.errors.join'),
                )
            } finally {
                setBusyInviteId(null)
            }
        },
        [busyInviteId, joinParty, navigateToParty, translate],
    )

    const handleDeclineInvite = useCallback(
        async (invite: PartyInvite) => {
            if (busyInviteId) return
            setBusyInviteId(invite.id)
            try {
                await declineInvite(invite.id)
            } finally {
                setBusyInviteId(null)
            }
        },
        [busyInviteId, declineInvite],
    )

    const handleGenerateWorkout = useCallback(
        async (wizardData: WizardData) => {
            const response = await generateAIWorkout(wizardData)
            await setCredits(response.remainingCredits)
            await refresh({ forceSync: true })
            setSuccessVisible(true)
        },
        [refresh, setCredits],
    )

    const hasFolders = folders.length > 0
    const isDraggingWorkout = draggedWorkout !== null
    const isUngroupedHovered = hoveredDropTarget?.kind === 'ungrouped'
    const hoveredDropFolderId =
        hoveredDropTarget?.kind === 'folder' ? hoveredDropTarget.folderId : null
    const hoveredTargetLabel = useMemo(() => {
        if (!hoveredDropTarget) return null
        if (hoveredDropTarget.kind === 'ungrouped') {
            return translate('week.ungrouped')
        }
        return getWorkoutFolderPathLabel(hoveredDropTarget.folderId, folderById)
    }, [folderById, hoveredDropTarget, translate])

    const editingFolder =
        folderModalState?.mode === 'edit' ? folderModalState.folder : null
    const editingFolderHasChildren = editingFolder
        ? (subfoldersByParentId[editingFolder.id]?.length ?? 0) > 0
        : false
    const parentFolderOptions = useMemo(() => {
        if (!folderModalState) return []
        if (folderModalState.mode === 'edit') {
            return rootFolders.filter(
                (item) => item.id !== folderModalState.folder.id,
            )
        }
        return rootFolders
    }, [folderModalState, rootFolders])

    return (
        <View
            ref={rootViewRef}
            onLayout={() => {
                rootViewRef.current?.measureInWindow((_x, y) => {
                    if (typeof y === 'number' && Number.isFinite(y)) {
                        rootTopYRef.current = y
                    }
                })
            }}
            style={{ flex: 1, backgroundColor: t.bg }}
        >
            <ScrollView
                ref={scrollViewRef}
                scrollEnabled={!isDraggingWorkout}
                scrollEventThrottle={16}
                onLayout={(event) => {
                    viewportHeightRef.current = event.nativeEvent.layout.height
                }}
                onContentSizeChange={(_width, height) => {
                    contentHeightRef.current = height
                }}
                onScroll={(event) => {
                    scrollOffsetRef.current = event.nativeEvent.contentOffset.y
                }}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 16,
                    paddingBottom: 48,
                    gap: 12,
                }}
                showsVerticalScrollIndicator={false}
            >
                <View style={{ marginBottom: 4 }}>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                            marginBottom: 12,
                        }}
                    >
                        {translate('week.routinesHeading')}
                    </Text>

                    {user ? (
                        <PartyEntryCard
                            activeParty={activeParty}
                            pendingInvitesCount={pendingInvites.length}
                            onCreateParty={() => {
                                setPartyCreateError(null)
                                setIsPartyWorkoutModalVisible(true)
                            }}
                            onJoinByCode={() => {
                                setJoinCodeError(null)
                                setIsJoinCodeModalVisible(true)
                            }}
                            onOpenActiveParty={navigateToParty}
                        />
                    ) : null}

                    {user && pendingInvites.length > 0 && !activeParty ? (
                        <View style={{ marginBottom: 12 }}>
                            <PartyInviteBanner
                                activeParty={null}
                                pendingInvites={pendingInvites}
                                busyInviteId={busyInviteId}
                                onOpenActiveParty={navigateToParty}
                                onAcceptInvite={(invite) =>
                                    void handleAcceptInvite(invite)
                                }
                                onDeclineInvite={(invite) =>
                                    void handleDeclineInvite(invite)
                                }
                            />
                        </View>
                    ) : null}

                    <View
                        style={{
                            flexDirection: 'row',
                            gap: 10,
                            marginBottom: 18,
                        }}
                    >
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => handleOpenCreateWorkout(null)}
                            style={{
                                flex: 1,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                backgroundColor: t.surface,
                                borderRadius: 10,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                borderWidth: 1,
                                borderColor: t.border,
                            }}
                        >
                            <Ionicons
                                name='clipboard-outline'
                                size={18}
                                color={t.textPrimary}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 14,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('week.newRoutineShort')}
                            </Text>
                        </TouchableOpacity>

                        {user ? (
                            <TouchableOpacity
                                activeOpacity={0.78}
                                onPress={() => setWizardVisible(true)}
                                style={{
                                    flex: 1,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    backgroundColor: t.accentSoft,
                                    borderRadius: 10,
                                    paddingVertical: 12,
                                    paddingHorizontal: 14,
                                    borderWidth: 1,
                                    borderColor: t.accent + '35',
                                }}
                            >
                                <Ionicons
                                    name='sparkles-outline'
                                    size={18}
                                    color={t.accent}
                                />
                                <Text
                                    style={{
                                        color: t.accent,
                                        fontSize: 14,
                                        fontWeight: '600',
                                    }}
                                >
                                    {translate('week.aiShort')}
                                </Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                        }}
                    >
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                fontWeight: '600',
                            }}
                        >
                            {translate('week.myRoutines', {
                                count: workouts.length,
                            })}
                        </Text>

                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() =>
                                setFolderModalState({
                                    mode: 'create',
                                    parentFolderId: null,
                                })
                            }
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                                backgroundColor: t.surface,
                                borderWidth: 1,
                                borderColor: t.border,
                            }}
                        >
                            <Ionicons
                                name='folder-outline'
                                size={14}
                                color={t.accent}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 12,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('week.newFolder')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {workouts.length === 0 && !hasFolders ? (
                    <EmptyWorkout />
                ) : (
                    <>
                        {rootFolders.map((folder) => {
                            const isFolderHovered =
                                hoveredDropFolderId === folder.id
                            const subfolders =
                                subfoldersByParentId[folder.id] ?? []

                            return (
                                <WorkoutFolderSection
                                    key={folder.id}
                                    folder={folder}
                                    depth={0}
                                    workouts={workoutsByFolder[folder.id] ?? []}
                                    subfolders={subfolders}
                                    workoutsByFolder={workoutsByFolder}
                                    expandedFolderIds={expandedFolderIds}
                                    isExpanded={Boolean(
                                        expandedFolderIds[folder.id],
                                    )}
                                    isDropTargetActive={isFolderHovered}
                                    hoveredDropFolderId={hoveredDropFolderId}
                                    isAnyWorkoutDragging={isDraggingWorkout}
                                    draggedWorkoutId={
                                        draggedWorkout?.id ?? null
                                    }
                                    onLayout={(event) => {
                                        const { y, height } =
                                            event.nativeEvent.layout
                                        folderBoundsRef.current[folder.id] = {
                                            start: y,
                                            end: y + height,
                                        }
                                    }}
                                    onBodyLayout={(y) => {
                                        folderBodyOffsetRef.current[folder.id] =
                                            y
                                    }}
                                    onSubfolderLayout={(subfolderId, event) => {
                                        const { y, height } =
                                            event.nativeEvent.layout
                                        subfolderRelBoundsRef.current[
                                            subfolderId
                                        ] = {
                                            parentId: folder.id,
                                            y,
                                            height,
                                        }
                                    }}
                                    onToggle={() =>
                                        toggleFolderExpanded(folder.id)
                                    }
                                    onToggleSubfolder={toggleFolderExpanded}
                                    onAddWorkout={() =>
                                        handleOpenCreateWorkout(folder.id)
                                    }
                                    onAddWorkoutToSubfolder={(subfolderId) =>
                                        handleOpenCreateWorkout(subfolderId)
                                    }
                                    onAddSubfolder={() =>
                                        setFolderModalState({
                                            mode: 'create',
                                            parentFolderId: folder.id,
                                        })
                                    }
                                    onRename={() =>
                                        setFolderModalState({
                                            mode: 'edit',
                                            folder,
                                        })
                                    }
                                    onRenameSubfolder={(subfolder) =>
                                        setFolderModalState({
                                            mode: 'edit',
                                            folder: subfolder,
                                        })
                                    }
                                    onDelete={() =>
                                        setDeleteFolderTarget(folder)
                                    }
                                    onDeleteSubfolder={(subfolder) =>
                                        setDeleteFolderTarget(subfolder)
                                    }
                                    onDragWorkoutStart={handleDragWorkoutStart}
                                    onDragWorkoutMove={handleDragWorkoutMove}
                                    onDragWorkoutEnd={handleDragWorkoutEnd}
                                />
                            )
                        })}

                        {ungroupedWorkouts.length > 0 ||
                        (hasFolders && isDraggingWorkout) ? (
                            <View
                                onLayout={(event) => {
                                    const { y, height } =
                                        event.nativeEvent.layout
                                    ungroupedBoundsRef.current = {
                                        start: y,
                                        end: y + height,
                                    }
                                }}
                                style={{
                                    gap: 12,
                                    borderRadius: 16,
                                    ...(hasFolders && isDraggingWorkout
                                        ? {
                                              padding: 12,
                                              borderWidth: 1.5,
                                              borderStyle: 'dashed',
                                              borderColor: isUngroupedHovered
                                                  ? t.accent
                                                  : t.border,
                                              backgroundColor:
                                                  isUngroupedHovered
                                                      ? t.accentSoft
                                                      : t.surface,
                                          }
                                        : null),
                                }}
                            >
                                {hasFolders ? (
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginTop: isDraggingWorkout
                                                ? 0
                                                : 4,
                                            paddingHorizontal: 2,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: isUngroupedHovered
                                                    ? t.accent
                                                    : t.textMuted,
                                                fontSize: 12,
                                                fontWeight: '700',
                                                textTransform: 'uppercase',
                                                letterSpacing: 0.6,
                                            }}
                                        >
                                            {translate('week.ungrouped')}
                                        </Text>
                                        {isUngroupedHovered ? (
                                            <Text
                                                style={{
                                                    color: t.accent,
                                                    fontSize: 12,
                                                    fontWeight: '700',
                                                }}
                                            >
                                                {translate(
                                                    'week.drag.dropHere',
                                                )}
                                            </Text>
                                        ) : null}
                                    </View>
                                ) : null}

                                {ungroupedWorkouts.length === 0 &&
                                isDraggingWorkout ? (
                                    <Text
                                        style={{
                                            color: isUngroupedHovered
                                                ? t.accent
                                                : t.textMuted,
                                            fontSize: 13,
                                            fontWeight: '600',
                                            textAlign: 'center',
                                            paddingVertical: 14,
                                        }}
                                    >
                                        {translate('week.drag.dropToUngrouped')}
                                    </Text>
                                ) : (
                                    ungroupedWorkouts.map((workout, index) => (
                                        <Workout
                                            key={workout.id}
                                            index={index}
                                            workout={workout}
                                            canDrag={hasFolders}
                                            isBeingDragged={
                                                draggedWorkout?.id ===
                                                workout.id
                                            }
                                            onDragStart={handleDragWorkoutStart}
                                            onDragMove={handleDragWorkoutMove}
                                            onDragEnd={handleDragWorkoutEnd}
                                        />
                                    ))
                                )}
                            </View>
                        ) : null}
                    </>
                )}
            </ScrollView>

            {draggedWorkout ? (
                <Animated.View
                    pointerEvents='none'
                    style={{
                        position: 'absolute',
                        left: 20,
                        right: 20,
                        top: 0,
                        zIndex: 999,
                        transform: [{ translateY: floatingYAnim }],
                        backgroundColor: t.card,
                        borderRadius: 14,
                        borderWidth: 1.5,
                        borderColor: t.accent,
                        paddingHorizontal: 16,
                        paddingVertical: 13,
                        ...Platform.select({
                            ios: {
                                shadowColor: t.shadow,
                                shadowOffset: { width: 0, height: 10 },
                                shadowOpacity: 0.24,
                                shadowRadius: 18,
                            },
                            android: { elevation: 12 },
                        }),
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <Ionicons
                            name='move-outline'
                            size={18}
                            color={t.accent}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '800',
                                }}
                            >
                                {draggedWorkout.title}
                            </Text>
                            {hoveredTargetLabel ? (
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: t.accent,
                                        fontSize: 12,
                                        fontWeight: '700',
                                        marginTop: 2,
                                    }}
                                >
                                    {translate('week.drag.moveTo', {
                                        target: hoveredTargetLabel,
                                    })}
                                </Text>
                            ) : null}
                        </View>
                    </View>
                </Animated.View>
            ) : null}

            <WorkoutFormModal
                visible={isCreateModalVisible}
                title={translate('workoutForm.createTitle')}
                submitLabel={translate('workoutForm.createAction')}
                initialFolderId={createTargetFolderId}
                folders={folders}
                onClose={() => {
                    setIsCreateModalVisible(false)
                    setCreateTargetFolderId(null)
                }}
                onSubmit={async (name, description, folderId) => {
                    await createWorkout(name, description, folderId)
                }}
            />

            <WorkoutFolderFormModal
                visible={folderModalState !== null}
                title={translate(
                    folderModalState?.mode === 'edit'
                        ? 'week.folder.editTitle'
                        : folderModalState?.parentFolderId
                          ? 'week.folder.createSubfolderTitle'
                          : 'week.folder.createTitle',
                )}
                initialName={editingFolder?.name ?? ''}
                initialParentFolderId={
                    folderModalState?.mode === 'edit'
                        ? (folderModalState.folder.parentFolderId ?? null)
                        : (folderModalState?.parentFolderId ?? null)
                }
                parentFolderOptions={parentFolderOptions}
                canChangeParent={!editingFolderHasChildren}
                submitLabel={translate(
                    folderModalState?.mode === 'edit'
                        ? 'week.folder.saveAction'
                        : 'week.folder.createAction',
                )}
                onClose={() => setFolderModalState(null)}
                onSubmit={async (name, parentFolderId) => {
                    if (folderModalState?.mode === 'edit') {
                        await updateFolder(
                            folderModalState.folder.id,
                            name,
                            editingFolderHasChildren
                                ? undefined
                                : parentFolderId,
                        )
                        if (parentFolderId) {
                            setExpandedFolderIds((previous) => ({
                                ...previous,
                                [parentFolderId]: true,
                            }))
                        }
                        return
                    }
                    await createFolder(name, parentFolderId)
                    if (parentFolderId) {
                        setExpandedFolderIds((previous) => ({
                            ...previous,
                            [parentFolderId]: true,
                        }))
                    }
                }}
            />

            <ConfirmModal
                visible={!!deleteFolderTarget}
                title={translate('week.folder.deleteTitle')}
                message={translate('week.folder.deleteMessage', {
                    name: deleteFolderTarget?.name ?? '',
                })}
                confirmLabel={translate('common.actions.delete')}
                isBusy={isDeletingFolder}
                onClose={() => setDeleteFolderTarget(null)}
                onConfirm={() => void handleConfirmDeleteFolder()}
            />

            <AIWizard
                visible={wizardVisible}
                onClose={() => setWizardVisible(false)}
                onRequestBuyCredits={openModal}
                onFinish={handleGenerateWorkout}
            />

            <CreditPurchaseModal
                visible={isModalVisible}
                step={step}
                payment={payment}
                creditQuantity={creditQuantity}
                documentNumber={documentNumber}
                isLoading={isLoading}
                isCreatingCheckout={isCreatingCheckout}
                isRefreshingStatus={isRefreshingStatus}
                errorMessage={errorMessage}
                onClose={closeModal}
                onCreditQuantityChange={setCreditQuantity}
                onDocumentNumberChange={setDocumentNumber}
                onContinue={goToDocumentStep}
                onBack={goBackStep}
                onGenerateCheckout={() => void generateCheckout()}
                onRefreshStatus={() => void refreshStatus()}
            />

            <ConfirmModal
                visible={successVisible}
                onClose={() => setSuccessVisible(false)}
                onConfirm={() => setSuccessVisible(false)}
                title={translate('week.generated.title')}
                message={translate('week.generated.message')}
                confirmLabel={translate('common.actions.close')}
                hideCancel
                confirmVariant='accent'
            />

            <SelectPartyWorkoutModal
                visible={isPartyWorkoutModalVisible}
                title={translate('party.selectWorkout.title')}
                subtitle={translate('party.selectWorkout.subtitle')}
                workouts={workouts}
                isBusy={isCreatingParty}
                errorMessage={partyCreateError}
                onClose={() => setIsPartyWorkoutModalVisible(false)}
                onSelect={(workoutId) =>
                    void handleCreatePartyWithWorkout(workoutId)
                }
            />

            <JoinPartyCodeModal
                visible={isJoinCodeModalVisible}
                isBusy={isJoiningByCode}
                errorMessage={joinCodeError}
                onClose={() => setIsJoinCodeModalVisible(false)}
                onSubmit={(code) => void handleJoinByCode(code)}
            />
        </View>
    )
}
