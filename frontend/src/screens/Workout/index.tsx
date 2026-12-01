import { AddMachineModal } from '@/src/components/AddMachineModal'
import { AppModal } from '@/src/components/AppModal'
import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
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
import { WorkoutConfirmModal } from './components/WorkoutConfirmModal'
import { WorkoutExerciseCard } from './components/WorkoutExerciseCard'
import { WorkoutHeader } from './components/WorkoutHeader'
import { WorkoutLoadingState } from './components/WorkoutLoadingState'
import { WorkoutPrCelebration } from './components/WorkoutPrCelebration'
import { WorkoutRestTimerCard } from './components/WorkoutRestTimerCard'
import { buildYouTubeTutorialUrl } from './helpers'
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
        isLoading,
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

    const [isAddMachineModalVisible, setIsAddMachineModalVisible] =
        useState(false)
    const [replaceTarget, setReplaceTarget] = useState<WorkoutMachine | null>(
        null,
    )
    const [menuTarget, setMenuTarget] = useState<WorkoutExerciseItem | null>(
        null,
    )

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

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{
                    paddingBottom: restStartedAt ? 120 : 48,
                }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps='handled'
            >
                {exercises.length > 0 ? (
                    exercises.map((item) => (
                        <WorkoutExerciseCard
                            key={item.machine.id}
                            item={item}
                            onChangeField={handleUpdateDraftField}
                            onToggleConfirm={handleToggleConfirmDraftField}
                            onFillPrevious={handleFillFromPrevious}
                            onDurationAction={handleDurationAction}
                            onOpenMenu={setMenuTarget}
                        />
                    ))
                ) : (
                    <View
                        style={{
                            paddingVertical: 52,
                            paddingHorizontal: 24,
                            alignItems: 'center',
                        }}
                    >
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 15,
                                fontWeight: '500',
                                textAlign: 'center',
                                lineHeight: 22,
                            }}
                        >
                            {translate('workout.emptySession')}
                        </Text>
                    </View>
                )}

                <View
                    style={{
                        paddingHorizontal: 16,
                        paddingTop: 18,
                        gap: 10,
                    }}
                >
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setIsAddMachineModalVisible(true)}
                        style={{
                            backgroundColor: t.accent,
                            borderRadius: 10,
                            paddingVertical: 13,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                        }}
                    >
                        <Ionicons name='add' size={20} color={t.btnColor} />
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 15,
                                fontWeight: '700',
                            }}
                        >
                            {translate('workout.addExercise')}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={handleQuit}
                        style={{
                            backgroundColor: t.surface,
                            borderRadius: 10,
                            paddingVertical: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 1,
                            borderColor: t.border,
                        }}
                    >
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 14,
                                fontWeight: '600',
                            }}
                        >
                            {translate('workout.discardWorkout')}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <WorkoutRestTimerCard
                restStartedAt={restStartedAt}
                targetSeconds={restTargetSeconds}
                remainingSeconds={restRemainingSeconds}
                onAdjust={handleAdjustRestTimer}
                onSkip={handleSkipRestTimer}
            />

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

                    {menuTarget?.canReplace ? (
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
                </View>
            </AppModal>

            <WorkoutConfirmModal
                modal={modal}
                onClose={handleCloseModal}
                onConfirm={handleModalConfirm}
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
