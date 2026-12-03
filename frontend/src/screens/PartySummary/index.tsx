import { UserAvatar } from '@/src/components/UserAvatar'
import { useAuth } from '@/src/contexts/AuthContext'
import { useI18n } from '@/src/contexts/I18nContext'
import { useParty } from '@/src/contexts/PartyContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { PartySnapshot } from '@/src/dtos/Party'
import { RootStackParamList } from '@/src/router/types'
import { formatTime } from '@/src/screens/Workout/helpers'
import { getPartyById } from '@/src/services/party'
import { Ionicons } from '@expo/vector-icons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useEffect, useMemo, useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Props = NativeStackScreenProps<RootStackParamList, 'PartySummary'>

export default function PartySummaryScreen({ navigation, route }: Props) {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user } = useAuth()
    const { activeParty, clearFinishedParty } = useParty()
    const insets = useSafeAreaInsets()
    const [fallbackParty, setFallbackParty] = useState<PartySnapshot | null>(
        null,
    )

    const party =
        activeParty?.id === route.params.partyId ? activeParty : fallbackParty

    useEffect(() => {
        if (party) return
        void getPartyById(route.params.partyId)
            .then(setFallbackParty)
            .catch(() => {})
    }, [party, route.params.partyId])

    const orderedMembers = useMemo(() => {
        if (!party) return []
        return [...party.members].sort((a, b) => {
            if (a.status === 'finished' && b.status !== 'finished') return -1
            if (b.status === 'finished' && a.status !== 'finished') return 1
            const volA =
                a.status === 'finished'
                    ? a.summaryVolume
                    : (a.liveState?.totalVolume ?? 0)
            const volB =
                b.status === 'finished'
                    ? b.summaryVolume
                    : (b.liveState?.totalVolume ?? 0)
            return volB - volA
        })
    }, [party])

    const handleDone = () => {
        clearFinishedParty()
        navigation.reset({
            index: 0,
            routes: [{ name: 'MainTabs' }],
        })
    }

    if (!party) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: t.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <ActivityIndicator size='large' color={t.accent} />
            </View>
        )
    }

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 32,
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
                        padding: 18,
                        alignItems: 'center',
                        gap: 8,
                    }}
                >
                    <View
                        style={{
                            width: 52,
                            height: 52,
                            borderRadius: 16,
                            backgroundColor: t.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons name='trophy' size={26} color={t.accent} />
                    </View>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 19,
                            fontWeight: '800',
                            textAlign: 'center',
                        }}
                    >
                        {translate('party.summary.title')}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            textAlign: 'center',
                        }}
                    >
                        {party.workoutTitle}
                    </Text>
                </View>

                <View style={{ gap: 10 }}>
                    {orderedMembers.map((member, index) => {
                        const isFinished = member.status === 'finished'
                        const isMe = user?.id === member.userId
                        const volume = isFinished
                            ? member.summaryVolume
                            : (member.liveState?.totalVolume ?? 0)
                        const sets = isFinished
                            ? member.summarySets
                            : (member.liveState?.totalConfirmedSets ?? 0)

                        return (
                            <View
                                key={member.userId}
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: isMe ? t.accent : t.border,
                                    padding: 14,
                                    gap: 10,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 10,
                                    }}
                                >
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 10,
                                            flex: 1,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color:
                                                    index === 0
                                                        ? t.accent
                                                        : t.textDim,
                                                fontSize: 15,
                                                fontWeight: '800',
                                                width: 22,
                                            }}
                                        >
                                            #{index + 1}
                                        </Text>
                                        <UserAvatar
                                            name={member.name}
                                            avatar={member.avatar}
                                            size={36}
                                        />
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                color: t.textPrimary,
                                                fontSize: 15,
                                                fontWeight: '700',
                                                flex: 1,
                                            }}
                                        >
                                            {member.name}
                                            {isMe
                                                ? ` (${translate('party.common.you')})`
                                                : ''}
                                        </Text>
                                    </View>

                                    <View
                                        style={{
                                            backgroundColor: isFinished
                                                ? t.successBg
                                                : t.accentSoft,
                                            paddingHorizontal: 9,
                                            paddingVertical: 4,
                                            borderRadius: 999,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: isFinished
                                                    ? t.success
                                                    : t.accent,
                                                fontSize: 11,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {translate(
                                                isFinished
                                                    ? 'party.status.finished'
                                                    : 'party.status.training',
                                            )}
                                        </Text>
                                    </View>
                                </View>

                                <View
                                    style={{
                                        flexDirection: 'row',
                                        gap: 10,
                                        borderTopWidth: 1,
                                        borderTopColor: t.border,
                                        paddingTop: 10,
                                    }}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: t.textMuted,
                                                fontSize: 11,
                                            }}
                                        >
                                            {translate(
                                                'workout.metrics.volume',
                                            )}
                                        </Text>
                                        <Text
                                            style={{
                                                color: t.textPrimary,
                                                fontSize: 14,
                                                fontWeight: '700',
                                                marginTop: 2,
                                            }}
                                        >
                                            {Math.round(
                                                volume,
                                            ).toLocaleString()}{' '}
                                            {translate('common.units.kg')}
                                        </Text>
                                    </View>

                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                color: t.textMuted,
                                                fontSize: 11,
                                            }}
                                        >
                                            {translate('workout.metrics.sets')}
                                        </Text>
                                        <Text
                                            style={{
                                                color: t.textPrimary,
                                                fontSize: 14,
                                                fontWeight: '700',
                                                marginTop: 2,
                                            }}
                                        >
                                            {sets}
                                        </Text>
                                    </View>

                                    {isFinished ? (
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={{
                                                    color: t.textMuted,
                                                    fontSize: 11,
                                                }}
                                            >
                                                {translate(
                                                    'workout.metrics.duration',
                                                )}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: t.textPrimary,
                                                    fontSize: 14,
                                                    fontWeight: '700',
                                                    marginTop: 2,
                                                }}
                                            >
                                                {formatTime(
                                                    member.summaryDurationSeconds,
                                                )}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>
                        )
                    })}
                </View>
            </ScrollView>

            <View
                style={{
                    backgroundColor: t.headerBg,
                    borderTopWidth: 1,
                    borderTopColor: t.border,
                    paddingHorizontal: 16,
                    paddingTop: 12,
                    paddingBottom: Math.max(insets.bottom, 14),
                }}
            >
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={handleDone}
                    style={{
                        backgroundColor: t.accent,
                        borderRadius: 12,
                        paddingVertical: 14,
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
                        {translate('party.summary.doneButton')}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}
