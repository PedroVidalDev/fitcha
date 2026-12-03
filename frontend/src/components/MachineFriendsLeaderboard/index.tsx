import { AppModal } from '@/src/components/AppModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { MachineLeaderboardEntry } from '@/src/dtos/Friend'
import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { formatLeaderboardMetric, getLeaderboardRankColor } from './helpers'
import { type MachineFriendsLeaderboardProps } from './types'

export function MachineFriendsLeaderboard(
    props: MachineFriendsLeaderboardProps,
) {
    const { entries, variant, onPressFriend } = props
    const { t } = useTheme()
    const { locale, t: translate } = useI18n()
    const [selectedEntry, setSelectedEntry] =
        useState<MachineLeaderboardEntry | null>(null)

    if (entries.length === 0) {
        return null
    }

    const kgUnit = translate('common.units.kg')
    const primaryKind = entries[0].metricKind
    const subtitleKey =
        primaryKind === 'duration'
            ? 'leaderboard.subtitleDuration'
            : primaryKind === 'reps'
              ? 'leaderboard.subtitleReps'
              : 'leaderboard.subtitle'

    const formatAchievedDate = (isoDate: string) => {
        const parsed = new Date(isoDate)
        if (Number.isNaN(parsed.getTime())) return ''
        return parsed.toLocaleDateString(locale, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        })
    }

    const detailModal = (
        <AppModal
            visible={Boolean(selectedEntry)}
            onClose={() => setSelectedEntry(null)}
            compact
        >
            {selectedEntry ? (
                <View style={{ alignItems: 'center', gap: 12 }}>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            borderRadius: 999,
                            backgroundColor:
                                getLeaderboardRankColor(
                                    selectedEntry.rank,
                                    t.accent,
                                ) + '22',
                        }}
                    >
                        <Ionicons
                            name='trophy'
                            size={14}
                            color={getLeaderboardRankColor(
                                selectedEntry.rank,
                                t.accent,
                            )}
                        />
                        <Text
                            style={{
                                color: getLeaderboardRankColor(
                                    selectedEntry.rank,
                                    t.accent,
                                ),
                                fontSize: 12,
                                fontWeight: '800',
                            }}
                        >
                            #{selectedEntry.rank} ·{' '}
                            {translate('leaderboard.modalTitle')}
                        </Text>
                    </View>

                    <UserAvatar
                        name={selectedEntry.name}
                        avatar={selectedEntry.avatar}
                        size={64}
                        ringColor={
                            selectedEntry.isCurrentUser
                                ? t.accent
                                : getLeaderboardRankColor(
                                      selectedEntry.rank,
                                      t.border,
                                  )
                        }
                        ringWidth={2.5}
                    />

                    <View style={{ alignItems: 'center', gap: 2 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textPrimary,
                                fontSize: 17,
                                fontWeight: '700',
                            }}
                        >
                            {selectedEntry.isCurrentUser
                                ? `${selectedEntry.name} (${translate('leaderboard.youBadge')})`
                                : selectedEntry.name}
                        </Text>
                        <Text
                            style={{
                                color: t.accent,
                                fontSize: 20,
                                fontWeight: '800',
                                fontVariant: ['tabular-nums'],
                                marginTop: 2,
                            }}
                        >
                            {formatLeaderboardMetric(
                                selectedEntry,
                                kgUnit,
                                false,
                            )}
                        </Text>
                        {selectedEntry.achievedAt ? (
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {formatAchievedDate(selectedEntry.achievedAt)}
                            </Text>
                        ) : null}
                    </View>

                    {!selectedEntry.isCurrentUser && onPressFriend ? (
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={() => {
                                const friendId = selectedEntry.userId
                                setSelectedEntry(null)
                                onPressFriend(friendId)
                            }}
                            style={{
                                width: '100%',
                                backgroundColor: t.accent,
                                borderRadius: 12,
                                paddingVertical: 12,
                                alignItems: 'center',
                            }}
                        >
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('leaderboard.openFriendProfile')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}

                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setSelectedEntry(null)}
                        style={{ paddingVertical: 8 }}
                    >
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 14,
                                fontWeight: '600',
                            }}
                        >
                            {translate('common.actions.close')}
                        </Text>
                    </TouchableOpacity>
                </View>
            ) : null}
        </AppModal>
    )

    if (variant === 'compact') {
        return (
            <>
                <View
                    style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: t.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            flexShrink: 0,
                        }}
                    >
                        <Ionicons name='trophy' size={14} color='#F59E0B' />
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textMuted,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {translate('leaderboard.compactLabel')}
                        </Text>
                    </View>

                    <ScrollView
                        horizontal
                        nestedScrollEnabled
                        showsHorizontalScrollIndicator={false}
                        style={{ flex: 1 }}
                        contentContainerStyle={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingRight: 2,
                        }}
                    >
                        {entries.map((entry) => {
                            const rankColor = getLeaderboardRankColor(
                                entry.rank,
                                t.textMuted,
                            )

                            return (
                                <TouchableOpacity
                                    key={entry.userId}
                                    activeOpacity={0.78}
                                    onPress={() => setSelectedEntry(entry)}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        flexShrink: 0,
                                        gap: 5,
                                        paddingLeft: 4,
                                        paddingRight: 8,
                                        paddingVertical: 3,
                                        borderRadius: 999,
                                        backgroundColor: entry.isCurrentUser
                                            ? t.accentSoft
                                            : t.surface,
                                        borderWidth: 1,
                                        borderColor: entry.isCurrentUser
                                            ? t.accent + '66'
                                            : t.border,
                                    }}
                                >
                                    <UserAvatar
                                        name={entry.name}
                                        avatar={entry.avatar}
                                        size={24}
                                        ringColor={rankColor}
                                        ringWidth={1.5}
                                    />
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: rankColor,
                                            fontSize: 11,
                                            fontWeight: '800',
                                        }}
                                    >
                                        #{entry.rank}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: entry.isCurrentUser
                                                ? t.accent
                                                : t.textPrimary,
                                            fontSize: 11,
                                            fontWeight: '700',
                                            fontVariant: ['tabular-nums'],
                                        }}
                                    >
                                        {formatLeaderboardMetric(
                                            entry,
                                            kgUnit,
                                            true,
                                        )}
                                    </Text>
                                </TouchableOpacity>
                            )
                        })}
                    </ScrollView>
                </View>

                {detailModal}
            </>
        )
    }

    return (
        <>
            <View
                style={{
                    borderTopWidth: 1,
                    borderTopColor: t.border,
                    paddingTop: 18,
                    marginTop: 18,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 12,
                    }}
                >
                    <View style={{ gap: 2 }}>
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                            }}
                        >
                            <Ionicons name='trophy' size={18} color='#F59E0B' />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 16,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('leaderboard.title')}
                            </Text>
                        </View>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 12,
                            }}
                        >
                            {translate(subtitleKey)}
                        </Text>
                    </View>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        gap: 10,
                    }}
                >
                    {entries.map((entry) => {
                        const rankColor = getLeaderboardRankColor(
                            entry.rank,
                            t.textMuted,
                        )
                        const isFirst = entry.rank === 1

                        return (
                            <TouchableOpacity
                                key={entry.userId}
                                activeOpacity={0.8}
                                onPress={() => setSelectedEntry(entry)}
                                style={{
                                    flex: 1,
                                    backgroundColor: entry.isCurrentUser
                                        ? t.accentSoft
                                        : t.card,
                                    borderRadius: 14,
                                    paddingVertical: 14,
                                    paddingHorizontal: 8,
                                    borderWidth: 1,
                                    borderColor: entry.isCurrentUser
                                        ? t.accent + '66'
                                        : t.border,
                                    alignItems: 'center',
                                    gap: 8,
                                }}
                            >
                                <View
                                    style={{
                                        paddingHorizontal: 8,
                                        paddingVertical: 2,
                                        borderRadius: 999,
                                        backgroundColor: rankColor + '22',
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: rankColor,
                                            fontSize: 11,
                                            fontWeight: '800',
                                        }}
                                    >
                                        #{entry.rank}
                                    </Text>
                                </View>

                                <UserAvatar
                                    name={entry.name}
                                    avatar={entry.avatar}
                                    size={isFirst ? 50 : 44}
                                    ringColor={
                                        entry.isCurrentUser
                                            ? t.accent
                                            : rankColor
                                    }
                                    ringWidth={2}
                                />

                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: entry.isCurrentUser
                                            ? t.accent
                                            : t.textPrimary,
                                        fontSize: 13,
                                        fontWeight: '700',
                                        fontVariant: ['tabular-nums'],
                                    }}
                                >
                                    {formatLeaderboardMetric(
                                        entry,
                                        kgUnit,
                                        true,
                                    )}
                                </Text>

                                {entry.isCurrentUser ? (
                                    <View
                                        style={{
                                            paddingHorizontal: 7,
                                            paddingVertical: 2,
                                            borderRadius: 999,
                                            backgroundColor: t.accent,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: t.btnColor,
                                                fontSize: 10,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {translate('leaderboard.youBadge')}
                                        </Text>
                                    </View>
                                ) : null}
                            </TouchableOpacity>
                        )
                    })}
                </View>
            </View>

            {detailModal}
        </>
    )
}
