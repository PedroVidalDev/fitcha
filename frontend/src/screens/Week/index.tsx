import { PartyInviteBanner } from '@/src/components/PartyInviteBanner'
import { SelectPartyWorkoutModal } from '@/src/components/SelectPartyWorkoutModal'
import { useParty } from '@/src/contexts/PartyContext'
import { PartyInvite, PartySnapshot } from '@/src/dtos/Party'
import { useWorkouts } from '@/src/hooks/useWorkouts'
import { MainTabParamList, RootStackParamList } from '@/src/router/types'
import { Ionicons } from '@expo/vector-icons'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import {
    CompositeNavigationProp,
    useFocusEffect,
    useNavigation,
} from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useCallback, useState } from 'react'
import { Alert, FlatList, Text, TouchableOpacity, View } from 'react-native'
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

type WeekNavigation = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Week'>,
    NativeStackNavigationProp<RootStackParamList>
>

export default function WeekScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user, setCredits } = useAuth()
    const navigation = useNavigation<WeekNavigation>()
    const { workouts, createWorkout, refresh } = useWorkouts()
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

    useFocusEffect(
        useCallback(() => {
            refresh()
            if (user) {
                void refreshActiveParty()
                void refreshPendingInvites()
            }
        }, [refresh, refreshActiveParty, refreshPendingInvites, user]),
    )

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

    const listHeader = (
        <View style={{ marginBottom: 14 }}>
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

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() => setIsCreateModalVisible(true)}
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
                }}
            >
                <Text
                    style={{
                        color: t.textMuted,
                        fontSize: 13,
                        fontWeight: '600',
                    }}
                >
                    {translate('week.myRoutines', { count: workouts.length })}
                </Text>
            </View>
        </View>
    )

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <FlatList
                data={workouts}
                keyExtractor={(item) => String(item.id)}
                ListHeaderComponent={listHeader}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 16,
                    paddingBottom: 40,
                    gap: 12,
                }}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={<EmptyWorkout />}
                renderItem={({ item: workout, index }) => {
                    return <Workout index={index} workout={workout} />
                }}
            />

            <WorkoutFormModal
                visible={isCreateModalVisible}
                title={translate('workoutForm.createTitle')}
                submitLabel={translate('workoutForm.createAction')}
                onClose={() => setIsCreateModalVisible(false)}
                onSubmit={async (name, description) => {
                    await createWorkout(name, description)
                }}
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
