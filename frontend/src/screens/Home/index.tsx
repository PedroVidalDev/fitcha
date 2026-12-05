import { ConfirmModal } from '@/src/components/ConfirmModal'
import { PartyInviteBanner } from '@/src/components/PartyInviteBanner'
import { useParty } from '@/src/contexts/PartyContext'
import { PartyInvite, PartySnapshot } from '@/src/dtos/Party'
import { useDashboardSummary } from '@/src/hooks/useDashboardSummary'
import { MainTabParamList, RootStackParamList } from '@/src/router/types'
import { Ionicons } from '@expo/vector-icons'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import {
    CompositeNavigationProp,
    useFocusEffect,
    useNavigation,
} from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useCallback, useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { AnimatedCard } from '../../components/AnimatedCard'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import {
    ActiveWorkoutSession,
    clearActiveWorkoutSession,
    getActiveWorkoutSession,
} from '../../services/activeWorkout'
import { HomeExerciseProgressRow } from './components/HomeExerciseProgressRow'
import { HomeHeroCard } from './components/HomeHeroCard'
import { HomeProgressAnalysisCard } from './components/HomeProgressAnalysisCard'
import { ResumeWorkoutModal } from './components/ResumeWorkoutModal'
import { getFirstName } from './helpers'
import { useHomeProgressAnalysis } from './hooks/useHomeProgressAnalysis'
import { type HomeScreenProps } from './types'

type Navigation = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Home'>,
    NativeStackNavigationProp<RootStackParamList>
>

export default function HomeScreen(props: HomeScreenProps) {
    void props

    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user } = useAuth()
    const navigation = useNavigation<Navigation>()
    const { summary, isLoading, refresh } = useDashboardSummary()
    const {
        activeParty,
        pendingInvites,
        refreshActiveParty,
        refreshPendingInvites,
        joinParty,
        declineInvite,
    } = useParty()
    const [activeWorkoutSession, setActiveWorkoutSession] =
        useState<ActiveWorkoutSession | null>(null)
    const [selectedWorkoutId, setSelectedWorkoutId] = useState<number | null>(
        null,
    )
    const [busyInviteId, setBusyInviteId] = useState<string | null>(null)
    const {
        status: analysisStatus,
        isLoadingStatus: isLoadingAnalysisStatus,
        isGenerating: isGeneratingAnalysis,
        isCreditConfirmVisible,
        closeCreditConfirm,
        refreshStatus: refreshAnalysisStatus,
        requestGenerate: requestGenerateAnalysis,
        confirmGenerateWithCredit,
    } = useHomeProgressAnalysis({
        onGenerated: (analysis) => {
            navigation.navigate('ProgressAnalysisDetail', {
                analysisId: analysis.id,
                initialAnalysis: analysis,
            })
        },
    })

    useFocusEffect(
        useCallback(() => {
            let isActive = true

            void refresh()
            if (user) {
                void refreshActiveParty()
                void refreshPendingInvites()
                void refreshAnalysisStatus()
            }
            void (async () => {
                const session = await getActiveWorkoutSession()

                if (!isActive) return
                setActiveWorkoutSession(session)
            })()

            return () => {
                isActive = false
            }
        }, [
            refresh,
            refreshActiveParty,
            refreshAnalysisStatus,
            refreshPendingInvites,
            user,
        ]),
    )

    const handleOpenActiveParty = useCallback(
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

    const handleAcceptPartyInvite = useCallback(
        async (invite: PartyInvite) => {
            if (busyInviteId) return
            setBusyInviteId(invite.id)
            try {
                const party = await joinParty(invite.partyId)
                handleOpenActiveParty(party)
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
        [busyInviteId, handleOpenActiveParty, joinParty, translate],
    )

    const handleDeclinePartyInvite = useCallback(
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

    useEffect(() => {
        if (summary.weekPlan.length === 0) {
            setSelectedWorkoutId(null)
            return
        }

        const stillExists = summary.weekPlan.some(
            (plan) => plan.dayIndex === selectedWorkoutId,
        )
        if (!stillExists) {
            setSelectedWorkoutId(
                summary.featuredPlanDay?.dayIndex ??
                    summary.weekPlan[0].dayIndex,
            )
        }
    }, [selectedWorkoutId, summary.featuredPlanDay, summary.weekPlan])

    const handleCloseActiveWorkoutSession = useCallback(() => {
        void (async () => {
            await clearActiveWorkoutSession()
            setActiveWorkoutSession(null)
        })()
    }, [])

    const handleResumeActiveWorkoutSession = useCallback(() => {
        if (!activeWorkoutSession) return

        navigation.navigate('Workout', {
            workoutId: activeWorkoutSession.workoutId,
            resume: true,
        })
        setActiveWorkoutSession(null)
    }, [activeWorkoutSession, navigation])

    if (isLoading) {
        return (
            <View
                style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                    backgroundColor: t.bg,
                }}
            >
                <ActivityIndicator size='large' color={t.accent} />
            </View>
        )
    }

    const firstName = getFirstName(
        user?.name,
        translate('home.greetingFallback'),
    )
    const selectedPlan =
        summary.weekPlan.find((plan) => plan.dayIndex === selectedWorkoutId) ??
        summary.featuredPlanDay ??
        summary.weekPlan[0] ??
        null

    return (
        <>
            <ScrollView
                style={{ flex: 1, backgroundColor: t.bg }}
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 36,
                    gap: 16,
                }}
                showsVerticalScrollIndicator={false}
            >
                <AnimatedCard index={0}>
                    <HomeHeroCard summary={summary} firstName={firstName} />
                </AnimatedCard>

                {user ? (
                    <PartyInviteBanner
                        activeParty={activeParty}
                        pendingInvites={pendingInvites}
                        busyInviteId={busyInviteId}
                        onOpenActiveParty={handleOpenActiveParty}
                        onAcceptInvite={(invite) =>
                            void handleAcceptPartyInvite(invite)
                        }
                        onDeclineInvite={(invite) =>
                            void handleDeclinePartyInvite(invite)
                        }
                    />
                ) : null}

                <AnimatedCard index={1}>
                    <HomeProgressAnalysisCard
                        status={analysisStatus}
                        isLoadingStatus={isLoadingAnalysisStatus}
                        isGenerating={isGeneratingAnalysis}
                        onGenerate={requestGenerateAnalysis}
                        onOpenLatest={(analysis) =>
                            navigation.navigate('ProgressAnalysisDetail', {
                                analysisId: analysis.id,
                                initialAnalysis: analysis,
                            })
                        }
                        onOpenHistory={() =>
                            navigation.navigate('ProgressAnalysisHistory')
                        }
                        onOpenCredits={() => navigation.navigate('Profile')}
                    />
                </AnimatedCard>

                <AnimatedCard index={2}>
                    <View
                        style={{
                            backgroundColor: t.card,
                            borderRadius: 14,
                            padding: 16,
                            borderWidth: 1,
                            borderColor: t.border,
                            gap: 12,
                        }}
                    >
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
                                    fontSize: 12,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('home.nextWorkout.kicker')}
                            </Text>
                            <TouchableOpacity
                                onPress={() => navigation.navigate('Week')}
                                hitSlop={8}
                            >
                                <Text
                                    style={{
                                        color: t.accent,
                                        fontSize: 13,
                                        fontWeight: '600',
                                    }}
                                >
                                    {translate('home.header.openWeek')}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {summary.weekPlan.length > 1 ? (
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ gap: 8 }}
                            >
                                {summary.weekPlan.map((plan) => {
                                    const isSelected =
                                        selectedPlan?.dayIndex === plan.dayIndex
                                    return (
                                        <TouchableOpacity
                                            key={plan.dayIndex}
                                            activeOpacity={0.78}
                                            onPress={() =>
                                                setSelectedWorkoutId(
                                                    plan.dayIndex,
                                                )
                                            }
                                            style={{
                                                paddingHorizontal: 12,
                                                paddingVertical: 7,
                                                borderRadius: 999,
                                                backgroundColor: isSelected
                                                    ? t.accent
                                                    : t.surface,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: isSelected
                                                        ? t.btnColor
                                                        : t.textPrimary,
                                                    fontSize: 13,
                                                    fontWeight: '600',
                                                }}
                                            >
                                                {plan.label}
                                            </Text>
                                        </TouchableOpacity>
                                    )
                                })}
                            </ScrollView>
                        ) : null}

                        {selectedPlan ? (
                            <>
                                <View style={{ gap: 4 }}>
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 8,
                                        }}
                                    >
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                flex: 1,
                                                color: t.textPrimary,
                                                fontSize: 19,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {selectedPlan.label}
                                        </Text>
                                        <View
                                            style={{
                                                backgroundColor: t.surface,
                                                paddingHorizontal: 9,
                                                paddingVertical: 3,
                                                borderRadius: 7,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    color: t.textMuted,
                                                    fontSize: 12,
                                                    fontWeight: '600',
                                                }}
                                            >
                                                {translate(
                                                    'week.machineCount',
                                                    {
                                                        count: selectedPlan.machineCount,
                                                        pluralSuffix:
                                                            selectedPlan.machineCount !==
                                                            1
                                                                ? 's'
                                                                : '',
                                                    },
                                                )}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text
                                        numberOfLines={2}
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 13,
                                            lineHeight: 19,
                                        }}
                                    >
                                        {selectedPlan.machineNames.length > 0
                                            ? selectedPlan.machineNames.join(
                                                  ', ',
                                              )
                                            : translate('day.emptyMachines')}
                                    </Text>
                                </View>

                                <View
                                    style={{
                                        flexDirection: 'row',
                                        gap: 10,
                                        marginTop: 2,
                                    }}
                                >
                                    {selectedPlan.machineCount > 0 ? (
                                        <TouchableOpacity
                                            activeOpacity={0.82}
                                            onPress={() =>
                                                navigation.navigate('Workout', {
                                                    workoutId:
                                                        selectedPlan.dayIndex,
                                                })
                                            }
                                            style={{
                                                flex: 1.5,
                                                backgroundColor: t.accent,
                                                borderRadius: 10,
                                                paddingVertical: 12,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: 7,
                                            }}
                                        >
                                            <Ionicons
                                                name='play'
                                                size={16}
                                                color={t.btnColor}
                                            />
                                            <Text
                                                style={{
                                                    color: t.btnColor,
                                                    fontSize: 15,
                                                    fontWeight: '700',
                                                }}
                                            >
                                                {translate(
                                                    'common.actions.startWorkout',
                                                )}
                                            </Text>
                                        </TouchableOpacity>
                                    ) : null}

                                    <TouchableOpacity
                                        activeOpacity={0.78}
                                        onPress={() =>
                                            navigation.navigate('Day', {
                                                workoutId:
                                                    selectedPlan.dayIndex,
                                            })
                                        }
                                        style={{
                                            flex: 1,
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
                                                color: t.textPrimary,
                                                fontSize: 14,
                                                fontWeight: '600',
                                            }}
                                        >
                                            {translate(
                                                'home.nextWorkout.detailsCta',
                                            )}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        ) : (
                            <View style={{ gap: 12 }}>
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 13,
                                        lineHeight: 19,
                                    }}
                                >
                                    {translate('home.featured.emptyPanel')}
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.82}
                                    onPress={() => navigation.navigate('Week')}
                                    style={{
                                        backgroundColor: t.accent,
                                        borderRadius: 10,
                                        paddingVertical: 12,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: t.btnColor,
                                            fontSize: 15,
                                            fontWeight: '700',
                                        }}
                                    >
                                        {translate('home.nextWorkout.emptyCta')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </AnimatedCard>

                {selectedPlan && selectedPlan.machineProgress.length > 0 ? (
                    <AnimatedCard index={2}>
                        <View style={{ gap: 8 }}>
                            <View style={{ paddingHorizontal: 2 }}>
                                <Text
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 17,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('home.progress.title')}
                                </Text>
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 12,
                                        marginTop: 2,
                                    }}
                                >
                                    {translate('home.progress.tapHint')}
                                </Text>
                            </View>

                            <View
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: t.border,
                                    overflow: 'hidden',
                                }}
                            >
                                {selectedPlan.machineProgress.map(
                                    (item, idx) => (
                                        <HomeExerciseProgressRow
                                            key={item.machineId}
                                            item={item}
                                            isLast={
                                                idx ===
                                                selectedPlan.machineProgress
                                                    .length -
                                                    1
                                            }
                                            onPress={() =>
                                                navigation.navigate(
                                                    'MachineDetail',
                                                    {
                                                        machineId:
                                                            item.machineId,
                                                    },
                                                )
                                            }
                                        />
                                    ),
                                )}
                            </View>
                        </View>
                    </AnimatedCard>
                ) : null}
            </ScrollView>

            <ResumeWorkoutModal
                activeWorkoutSession={activeWorkoutSession}
                onClose={handleCloseActiveWorkoutSession}
                onConfirm={handleResumeActiveWorkoutSession}
            />

            <ConfirmModal
                visible={isCreditConfirmVisible}
                title={translate('progressAnalysis.creditConfirm.title')}
                message={translate('progressAnalysis.creditConfirm.message', {
                    days: analysisStatus?.daysUntilNextFree ?? 20,
                    credits: analysisStatus?.userCredits ?? 0,
                })}
                confirmLabel={translate(
                    'progressAnalysis.creditConfirm.confirm',
                )}
                cancelLabel={translate('common.actions.cancel')}
                confirmVariant='accent'
                onClose={closeCreditConfirm}
                onConfirm={confirmGenerateWithCredit}
            />
        </>
    )
}
