import { CategoryBadge } from '@/src/components/CategoryBadge'
import { ConfirmModal } from '@/src/components/ConfirmModal'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { CopyFriendWorkoutsResponse } from '@/src/dtos/Friend'
import { RootStackParamList } from '@/src/router/types'
import { copyFriendWorkouts } from '@/src/services/friends'
import {
    loadWorkoutData,
    markWorkoutDataStale,
} from '@/src/services/workoutData'
import { Ionicons } from '@expo/vector-icons'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useLayoutEffect, useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import {
    formatMachineHighlightMetric,
    formatMachineSetsSummary,
} from '../FriendProfile/helpers'

type Route = RouteProp<RootStackParamList, 'FriendWorkoutDetail'>
type Navigation = NativeStackNavigationProp<
    RootStackParamList,
    'FriendWorkoutDetail'
>

export default function FriendWorkoutDetailScreen() {
    const { t } = useTheme()
    const { locale, t: translate } = useI18n()
    const route = useRoute<Route>()
    const navigation = useNavigation<Navigation>()
    const { friendId, friendName, workout } = route.params
    const kgUnit = translate('common.units.kg')

    const [isCopying, setIsCopying] = useState(false)
    const [copyError, setCopyError] = useState('')
    const [copiedResult, setCopiedResult] =
        useState<CopyFriendWorkoutsResponse | null>(null)

    useLayoutEffect(() => {
        navigation.setOptions({
            title: workout.title || translate('friendWorkoutDetail.navTitle'),
        })
    }, [navigation, translate, workout.title])

    const handleCopyWorkout = async () => {
        if (isCopying) return
        setIsCopying(true)
        setCopyError('')
        try {
            const response = await copyFriendWorkouts(friendId, [workout.id])
            markWorkoutDataStale()
            await loadWorkoutData({ forceSync: true }).catch(() => {})
            setCopiedResult(response)
        } catch (error) {
            setCopyError(
                error instanceof Error
                    ? error.message
                    : translate('friendWorkouts.errors.copy'),
            )
        } finally {
            setIsCopying(false)
        }
    }

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 40,
                    gap: 14,
                }}
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: t.border,
                        padding: 16,
                        gap: 10,
                    }}
                >
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 19,
                            fontWeight: '800',
                        }}
                    >
                        {workout.title}
                    </Text>

                    {workout.description ? (
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
                            }}
                        >
                            {workout.description}
                        </Text>
                    ) : null}

                    <Text
                        style={{
                            color: t.textDim,
                            fontSize: 12,
                            fontWeight: '600',
                        }}
                    >
                        {translate('day.machineCount', {
                            count: workout.machines.length,
                            pluralSuffix:
                                workout.machines.length === 1 ? '' : 's',
                        })}
                    </Text>

                    <TouchableOpacity
                        activeOpacity={0.82}
                        disabled={isCopying}
                        onPress={() => void handleCopyWorkout()}
                        style={{
                            marginTop: 4,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            backgroundColor: t.accent,
                            borderRadius: 11,
                            paddingVertical: 12,
                        }}
                    >
                        {isCopying ? (
                            <ActivityIndicator
                                size='small'
                                color={t.btnColor}
                            />
                        ) : (
                            <Ionicons
                                name='copy-outline'
                                size={17}
                                color={t.btnColor}
                            />
                        )}
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {isCopying
                                ? translate('friendWorkouts.copying')
                                : translate('friendWorkouts.copyOne')}
                        </Text>
                    </TouchableOpacity>
                </View>

                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 15,
                        fontWeight: '700',
                        paddingHorizontal: 2,
                    }}
                >
                    {translate('friendWorkoutDetail.recordsHeading', {
                        name: friendName,
                    })}
                </Text>

                {workout.machines.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: t.card,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: t.border,
                            padding: 18,
                        }}
                    >
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                            }}
                        >
                            {translate('friendWorkoutDetail.emptyMachines')}
                        </Text>
                    </View>
                ) : (
                    workout.machines.map((machine, index) => {
                        const hasRecord =
                            machine.sessionCount > 0 &&
                            machine.bestMetricValue > 0
                        const setsSummary = formatMachineSetsSummary(
                            machine.bestSets,
                            machine.metricKind,
                            kgUnit,
                        )
                        const unit = translate(
                            machine.sessionCount === 1
                                ? 'friendProfile.topMachines.sessionSingular'
                                : 'friendProfile.topMachines.sessionPlural',
                        )
                        const lastDate = machine.lastPerformedAt
                            ? new Date(
                                  machine.lastPerformedAt,
                              ).toLocaleDateString(locale, {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                              })
                            : null

                        return (
                            <View
                                key={machine.machineId}
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: t.border,
                                    padding: 14,
                                    gap: 10,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 12,
                                    }}
                                >
                                    {machine.photo ? (
                                        <MachineImage
                                            uri={machine.photo}
                                            style={{
                                                width: 46,
                                                height: 46,
                                                borderRadius: 12,
                                                borderWidth: 1,
                                                borderColor: t.border,
                                            }}
                                        />
                                    ) : (
                                        <View
                                            style={{
                                                width: 46,
                                                height: 46,
                                                borderRadius: 12,
                                                backgroundColor: t.accentSoft,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <Ionicons
                                                name='barbell-outline'
                                                size={20}
                                                color={t.accent}
                                            />
                                        </View>
                                    )}

                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                color: t.textPrimary,
                                                fontSize: 15,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {index + 1}. {machine.name}
                                        </Text>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                flexWrap: 'wrap',
                                                gap: 8,
                                                marginTop: 4,
                                            }}
                                        >
                                            <CategoryBadge
                                                categoryKey={
                                                    machine.categoryKey
                                                }
                                            />
                                            {machine.sessionCount > 0 ? (
                                                <Text
                                                    style={{
                                                        color: t.textMuted,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {translate(
                                                        'friendProfile.topMachines.sessions',
                                                        {
                                                            count: machine.sessionCount,
                                                            unit,
                                                        },
                                                    )}
                                                </Text>
                                            ) : null}
                                        </View>
                                    </View>
                                </View>

                                {hasRecord ? (
                                    <View
                                        style={{
                                            backgroundColor: t.surface,
                                            borderRadius: 12,
                                            borderWidth: 1,
                                            borderColor: t.border,
                                            padding: 12,
                                            gap: 6,
                                        }}
                                    >
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 8,
                                            }}
                                        >
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 6,
                                                }}
                                            >
                                                <Ionicons
                                                    name='trophy-outline'
                                                    size={15}
                                                    color={t.accent}
                                                />
                                                <Text
                                                    style={{
                                                        color: t.accent,
                                                        fontSize: 15,
                                                        fontWeight: '800',
                                                        fontVariant: [
                                                            'tabular-nums',
                                                        ],
                                                    }}
                                                >
                                                    {formatMachineHighlightMetric(
                                                        machine,
                                                        kgUnit,
                                                    )}
                                                </Text>
                                            </View>

                                            {machine.metricKind === 'weight' &&
                                            machine.bestMaxWeight > 0 ? (
                                                <Text
                                                    style={{
                                                        color: t.textMuted,
                                                        fontSize: 12,
                                                        fontWeight: '600',
                                                    }}
                                                >
                                                    {translate(
                                                        'friendWorkoutDetail.maxWeight',
                                                        {
                                                            weight: `${machine.bestMaxWeight}${kgUnit}`,
                                                        },
                                                    )}
                                                </Text>
                                            ) : null}
                                        </View>

                                        {setsSummary ? (
                                            <Text
                                                style={{
                                                    color: t.textPrimary,
                                                    fontSize: 13,
                                                    fontWeight: '600',
                                                    fontVariant: [
                                                        'tabular-nums',
                                                    ],
                                                }}
                                            >
                                                {setsSummary}
                                            </Text>
                                        ) : null}

                                        {lastDate ? (
                                            <Text
                                                style={{
                                                    color: t.textDim,
                                                    fontSize: 11,
                                                }}
                                            >
                                                {lastDate}
                                            </Text>
                                        ) : null}
                                    </View>
                                ) : (
                                    <Text
                                        style={{
                                            color: t.textDim,
                                            fontSize: 12,
                                            fontStyle: 'italic',
                                        }}
                                    >
                                        {translate(
                                            'friendWorkoutDetail.noRecord',
                                        )}
                                    </Text>
                                )}
                            </View>
                        )
                    })
                )}
            </ScrollView>

            <ConfirmModal
                visible={!!copiedResult}
                title={translate('friendWorkouts.copiedTitle')}
                message={translate('friendWorkouts.copiedMessageSingle', {
                    folderName: copiedResult?.folder.name ?? friendName,
                })}
                confirmLabel={translate('friendWorkouts.goToWorkouts')}
                cancelLabel={translate('common.actions.close')}
                confirmVariant='accent'
                onClose={() => setCopiedResult(null)}
                onConfirm={() => {
                    setCopiedResult(null)
                    navigation.navigate('MainTabs', { screen: 'Week' })
                }}
            />

            <ConfirmModal
                visible={!!copyError}
                title={translate('friendWorkouts.navTitle')}
                message={copyError}
                confirmLabel={translate('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={() => setCopyError('')}
                onConfirm={() => setCopyError('')}
            />
        </View>
    )
}
