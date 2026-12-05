import { AddMachineModal } from '@/src/components/AddMachineModal'
import { AppModal } from '@/src/components/AppModal'
import { ExerciseImageGalleryModal } from '@/src/components/ExerciseImageGalleryModal'
import { resolveMachineImages } from '@/src/components/ExerciseImageGalleryModal/helpers'
import { ExerciseInstructionsModal } from '@/src/components/ExerciseInstructionsModal'
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import {
    Alert,
    Linking,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { FriendLiveWorkoutView } from './components/FriendLiveWorkoutView'
import { PartyMemberSwitcher } from './components/PartyMemberSwitcher'
import { WorkoutConfirmModal } from './components/WorkoutConfirmModal'
import { WorkoutExerciseCard } from './components/WorkoutExerciseCard'
import { WorkoutFooterActions } from './components/WorkoutFooterActions'
import { WorkoutHeader } from './components/WorkoutHeader'
import { WorkoutLoadingState } from './components/WorkoutLoadingState'
import { WorkoutPrCelebration } from './components/WorkoutPrCelebration'
import { WorkoutRestTimerCard } from './components/WorkoutRestTimerCard'
import { buildYouTubeTutorialUrl } from './helpers'
import { useWorkoutLeaderboards } from './hooks/useWorkoutLeaderboards'
import {
    type WorkoutExerciseItem,
    type WorkoutMachine,
    type WorkoutScreenProps,
} from './types'
import { useWorkoutScreen } from './useWorkoutScreen'

export default function WorkoutScreen(props: WorkoutScreenProps) {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const {
        exercises,
        currentExercise,
        currentIdx,
        canGoPrev,
        isLast,
        isLoading,
        isPartyMode,
        partySnapshot,
        isPartyConnected,
        currentUserId,
        viewingUserId,
        viewingMember,
        latestPrNotice,
        clearPrNotice,
        handleSelectPartyMember,
        elapsed,
        totalVolume,
        totalConfirmedSets,
        restStartedAt,
        restTargetSeconds,
        restRemainingSeconds,
        modal,
        prCelebration,
        handleCloseModal,
        handlePrCelebrationFinished,
        handleModalConfirm,
        handleQuit,
        handleFinish,
        handleSelectExercise,
        handlePreviousExercise,
        handleNextOrFinish,
        handleStartRestTimer,
        handleSkipRestTimer,
        handleAdjustRestTimer,
        handleAddTemporaryMachine,
        handleReplaceMachine,
        handleRequestRemoveMachine,
        sessionCatalogMachineIds,
        sessionUserMachineIds,
        handleUpdateDraftField,
        handleToggleConfirmDraftField,
        handleFillFromPrevious,
        handleDurationAction,
    } = useWorkoutScreen(props)

    const leaderboardsByCatalogId = useWorkoutLeaderboards(
        sessionCatalogMachineIds,
    )
    const currentLeaderboardEntries = currentExercise?.machine.catalogMachineId
        ? (leaderboardsByCatalogId[currentExercise.machine.catalogMachineId] ??
          [])
        : []

    const [isAddMachineModalVisible, setIsAddMachineModalVisible] =
        useState(false)
    const [replaceTarget, setReplaceTarget] = useState<WorkoutMachine | null>(
        null,
    )
    const [menuTarget, setMenuTarget] = useState<WorkoutExerciseItem | null>(
        null,
    )
    const [instructionsTarget, setInstructionsTarget] =
        useState<WorkoutMachine | null>(null)
    const [galleryTarget, setGalleryTarget] = useState<WorkoutMachine | null>(
        null,
    )

    useEffect(() => {
        if (!latestPrNotice) return
        const timer = setTimeout(() => {
            clearPrNotice()
        }, 4200)
        return () => clearTimeout(timer)
    }, [clearPrNotice, latestPrNotice])

    const handleOpenTutorial = async (machineName: string) => {
        setMenuTarget(null)
        try {
            await Linking.openURL(buildYouTubeTutorialUrl(machineName))
        } catch {
            Alert.alert(
                translate('workout.tutorial.errorTitle'),
                translate('workout.tutorial.errorMessage'),
            )
        }
    }

    if (isLoading) {
        return <WorkoutLoadingState />
    }

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <WorkoutHeader
                elapsed={elapsed}
                totalVolume={totalVolume}
                totalConfirmedSets={totalConfirmedSets}
                isRestActive={restStartedAt !== null}
                onToggleRestTimer={
                    restStartedAt ? handleSkipRestTimer : handleStartRestTimer
                }
                onFinish={handleFinish}
                onQuit={handleQuit}
            />

            {isPartyMode && partySnapshot ? (
                <PartyMemberSwitcher
                    members={partySnapshot.members}
                    currentUserId={currentUserId}
                    selectedUserId={viewingUserId}
                    totalExercises={partySnapshot.exercises.length}
                    isConnected={isPartyConnected}
                    onSelectMember={handleSelectPartyMember}
                />
            ) : null}

            {isPartyMode && latestPrNotice ? (
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={clearPrNotice}
                    style={{
                        backgroundColor: t.accent,
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                    }}
                >
                    <Ionicons name='flame' size={16} color={t.btnColor} />
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.btnColor,
                            fontSize: 12,
                            fontWeight: '700',
                        }}
                    >
                        {translate('party.prNotice', {
                            name: latestPrNotice.memberName,
                            exercise: latestPrNotice.exerciseName,
                        })}
                    </Text>
                </TouchableOpacity>
            ) : null}

            {viewingMember && partySnapshot ? (
                <FriendLiveWorkoutView
                    member={viewingMember}
                    exercises={partySnapshot.exercises}
                    onBackToMyWorkout={() =>
                        handleSelectPartyMember(currentUserId)
                    }
                />
            ) : (
                <>
                    <View
                        style={{
                            backgroundColor: t.headerBg,
                            borderBottomWidth: 1,
                            borderBottomColor: t.border,
                            paddingVertical: 10,
                        }}
                    >
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{
                                paddingHorizontal: 16,
                                gap: 8,
                                alignItems: 'center',
                            }}
                        >
                            {exercises.map((item, index) => {
                                const isCurrent = index === currentIdx
                                return (
                                    <TouchableOpacity
                                        key={item.machine.id}
                                        activeOpacity={0.78}
                                        onPress={() =>
                                            handleSelectExercise(index)
                                        }
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            paddingHorizontal: 12,
                                            paddingVertical: 7,
                                            borderRadius: 999,
                                            backgroundColor: isCurrent
                                                ? t.accent
                                                : item.isComplete
                                                  ? t.successBg
                                                  : t.surface,
                                            borderWidth: 1,
                                            borderColor: isCurrent
                                                ? t.accent
                                                : item.isComplete
                                                  ? t.success + '55'
                                                  : t.border,
                                            maxWidth: 180,
                                        }}
                                    >
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                color: isCurrent
                                                    ? t.btnColor
                                                    : item.isComplete
                                                      ? t.success
                                                      : t.textPrimary,
                                                fontSize: 13,
                                                fontWeight: '600',
                                            }}
                                        >
                                            {index + 1}. {item.machine.name}
                                        </Text>
                                        {item.isComplete ? (
                                            <Ionicons
                                                name='checkmark-circle'
                                                size={15}
                                                color={
                                                    isCurrent
                                                        ? t.btnColor
                                                        : t.success
                                                }
                                            />
                                        ) : null}
                                    </TouchableOpacity>
                                )
                            })}

                            {!isPartyMode ? (
                                <TouchableOpacity
                                    activeOpacity={0.78}
                                    onPress={() =>
                                        setIsAddMachineModalVisible(true)
                                    }
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                        paddingHorizontal: 12,
                                        paddingVertical: 7,
                                        borderRadius: 999,
                                        backgroundColor: t.accentSoft,
                                        borderWidth: 1,
                                        borderColor: t.accent + '40',
                                    }}
                                >
                                    <Ionicons
                                        name='add'
                                        size={16}
                                        color={t.accent}
                                    />
                                    <Text
                                        style={{
                                            color: t.accent,
                                            fontSize: 13,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {translate('common.actions.add')}
                                    </Text>
                                </TouchableOpacity>
                            ) : null}
                        </ScrollView>
                    </View>

                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={{
                            padding: 16,
                            paddingBottom: restStartedAt ? 104 : 28,
                            gap: 14,
                        }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps='handled'
                    >
                        {currentExercise ? (
                            <WorkoutExerciseCard
                                item={currentExercise}
                                position={currentIdx + 1}
                                total={exercises.length}
                                leaderboardEntries={currentLeaderboardEntries}
                                onChangeField={handleUpdateDraftField}
                                onToggleConfirm={handleToggleConfirmDraftField}
                                onFillPrevious={handleFillFromPrevious}
                                onDurationAction={handleDurationAction}
                                onOpenImages={setGalleryTarget}
                                onOpenInstructions={setInstructionsTarget}
                                onOpenTutorial={(name) =>
                                    void handleOpenTutorial(name)
                                }
                                onOpenMenu={setMenuTarget}
                            />
                        ) : (
                            <View
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: t.border,
                                    paddingVertical: 44,
                                    paddingHorizontal: 20,
                                    alignItems: 'center',
                                    gap: 14,
                                }}
                            >
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 14,
                                        textAlign: 'center',
                                        lineHeight: 20,
                                    }}
                                >
                                    {translate('workout.emptySession')}
                                </Text>
                                {!isPartyMode ? (
                                    <TouchableOpacity
                                        activeOpacity={0.82}
                                        onPress={() =>
                                            setIsAddMachineModalVisible(true)
                                        }
                                        style={{
                                            backgroundColor: t.accent,
                                            paddingHorizontal: 18,
                                            paddingVertical: 11,
                                            borderRadius: 10,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: t.btnColor,
                                                fontSize: 14,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {translate('workout.addExercise')}
                                        </Text>
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        )}

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={handleQuit}
                            style={{
                                alignSelf: 'center',
                                paddingVertical: 10,
                                paddingHorizontal: 16,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.danger,
                                    fontSize: 13,
                                    fontWeight: '600',
                                }}
                            >
                                {translate(
                                    isPartyMode
                                        ? 'party.lobby.leaveButton'
                                        : 'workout.discardWorkout',
                                )}
                            </Text>
                        </TouchableOpacity>
                    </ScrollView>

                    <WorkoutRestTimerCard
                        restStartedAt={restStartedAt}
                        targetSeconds={restTargetSeconds}
                        remainingSeconds={restRemainingSeconds}
                        onAdjust={handleAdjustRestTimer}
                        onConfirmReady={handleSkipRestTimer}
                    />

                    {currentExercise ? (
                        <WorkoutFooterActions
                            canGoBack={canGoPrev}
                            isLast={isLast}
                            onPressBack={handlePreviousExercise}
                            onPressNext={handleNextOrFinish}
                        />
                    ) : null}
                </>
            )}

            <AppModal
                visible={!!menuTarget}
                onClose={() => setMenuTarget(null)}
                compact
            >
                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 17,
                        fontWeight: '700',
                        marginBottom: 4,
                    }}
                >
                    {menuTarget?.machine.name}
                </Text>
                <Text
                    style={{
                        color: t.textMuted,
                        fontSize: 13,
                        marginBottom: 16,
                    }}
                >
                    {translate('workout.exerciseMenu.title')}
                </Text>

                <View style={{ gap: 8 }}>
                    {menuTarget?.machine.instructions &&
                    menuTarget.machine.instructions.length > 0 ? (
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => {
                                const target = menuTarget.machine
                                setMenuTarget(null)
                                setInstructionsTarget(target)
                            }}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                borderRadius: 10,
                                backgroundColor: t.surface,
                            }}
                        >
                            <Ionicons
                                name='list-outline'
                                size={20}
                                color={t.accent}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('exerciseInstructions.cta')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}

                    <TouchableOpacity
                        activeOpacity={0.78}
                        onPress={() => {
                            if (menuTarget) {
                                void handleOpenTutorial(menuTarget.machine.name)
                            }
                        }}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 12,
                            paddingVertical: 12,
                            paddingHorizontal: 14,
                            borderRadius: 10,
                            backgroundColor: t.surface,
                        }}
                    >
                        <Ionicons
                            name='logo-youtube'
                            size={20}
                            color='#FF0033'
                        />
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 15,
                                fontWeight: '600',
                            }}
                        >
                            {translate('workout.tutorial.cta')}
                        </Text>
                    </TouchableOpacity>

                    {!isPartyMode && menuTarget?.canReplace ? (
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => {
                                const target = menuTarget.machine
                                setMenuTarget(null)
                                setReplaceTarget(target)
                            }}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                borderRadius: 10,
                                backgroundColor: t.surface,
                            }}
                        >
                            <Ionicons
                                name='swap-horizontal'
                                size={20}
                                color={t.textPrimary}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('workout.replaceMachine.title')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}

                    {!isPartyMode ? (
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => {
                                if (!menuTarget) return
                                const target = menuTarget.machine
                                setMenuTarget(null)
                                handleRequestRemoveMachine(target)
                            }}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                borderRadius: 10,
                                backgroundColor: t.dangerBg,
                            }}
                        >
                            <Ionicons
                                name='trash-outline'
                                size={20}
                                color={t.danger}
                            />
                            <Text
                                style={{
                                    color: t.danger,
                                    fontSize: 15,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('workout.removeMachine.confirm')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            </AppModal>

            <WorkoutConfirmModal
                modal={modal}
                onClose={handleCloseModal}
                onConfirm={handleModalConfirm}
            />

            <ExerciseInstructionsModal
                visible={!!instructionsTarget}
                exerciseName={instructionsTarget?.name ?? ''}
                description={instructionsTarget?.description}
                instructions={instructionsTarget?.instructions ?? []}
                onClose={() => setInstructionsTarget(null)}
            />

            <ExerciseImageGalleryModal
                visible={!!galleryTarget}
                title={galleryTarget?.name ?? ''}
                images={resolveMachineImages(
                    galleryTarget?.photo,
                    galleryTarget?.images,
                )}
                onClose={() => setGalleryTarget(null)}
            />

            <AddMachineModal
                visible={isAddMachineModalVisible}
                onClose={() => setIsAddMachineModalVisible(false)}
                onAdd={handleAddTemporaryMachine}
                excludedMachineIds={sessionCatalogMachineIds}
                excludedUserMachineIds={sessionUserMachineIds}
            />

            <AddMachineModal
                visible={!!replaceTarget}
                onClose={() => setReplaceTarget(null)}
                onAdd={(selected) => {
                    if (replaceTarget) {
                        handleReplaceMachine(replaceTarget.id, selected)
                    }
                    setReplaceTarget(null)
                }}
                substitutionGroup={replaceTarget?.substitutionGroup}
                excludedMachineIds={sessionCatalogMachineIds.filter(
                    (id) => id !== replaceTarget?.catalogMachineId,
                )}
                hideCategoryFilters
                titleKey='workout.replaceMachine.title'
                actionLabelKey='workout.replaceMachine.confirm'
            />

            <WorkoutPrCelebration
                celebration={prCelebration}
                onFinished={handlePrCelebrationFinished}
            />
        </View>
    )
}
