import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { PartyEntryCardProps } from './types'

export function PartyEntryCard(props: PartyEntryCardProps) {
    const {
        activeParty,
        pendingInvitesCount,
        onCreateParty,
        onJoinByCode,
        onOpenActiveParty,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const isOpenParty =
        activeParty &&
        (activeParty.status === 'lobby' || activeParty.status === 'active')

    if (isOpenParty) {
        return (
            <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => onOpenActiveParty(activeParty)}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    backgroundColor: t.accentSoft,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: t.accent + '45',
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    marginBottom: 12,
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
                    <View
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: t.accent,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons name='people' size={18} color={t.btnColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textPrimary,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.entry.activeTitle', {
                                title: activeParty.workoutTitle,
                            })}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 12,
                                marginTop: 2,
                            }}
                        >
                            {translate(
                                activeParty.status === 'active'
                                    ? 'party.banner.activeSubtitle'
                                    : 'party.banner.lobbySubtitle',
                                {
                                    count: activeParty.members.length,
                                    max: activeParty.maxMembers,
                                },
                            )}
                        </Text>
                    </View>
                </View>

                <Ionicons name='chevron-forward' size={18} color={t.accent} />
            </TouchableOpacity>
        )
    }

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: t.border,
                padding: 12,
                marginBottom: 12,
                gap: 10,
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
                        gap: 8,
                        flex: 1,
                    }}
                >
                    <View
                        style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            backgroundColor: t.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='people-outline'
                            size={16}
                            color={t.accent}
                        />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.entry.title')}
                        </Text>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textMuted,
                                fontSize: 12,
                            }}
                        >
                            {translate('party.entry.subtitle')}
                        </Text>
                    </View>
                </View>

                {pendingInvitesCount > 0 ? (
                    <View
                        style={{
                            backgroundColor: t.accent,
                            borderRadius: 999,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                        }}
                    >
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {pendingInvitesCount}
                        </Text>
                    </View>
                ) : null}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onCreateParty}
                    style={{
                        flex: 1.3,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        backgroundColor: t.accent,
                        borderRadius: 9,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                    }}
                >
                    <Ionicons
                        name='add-circle-outline'
                        size={17}
                        color={t.btnColor}
                    />
                    <Text
                        style={{
                            color: t.btnColor,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        {translate('party.entry.createButton')}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={onJoinByCode}
                    style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        backgroundColor: t.surface,
                        borderRadius: 9,
                        borderWidth: 1,
                        borderColor: t.border,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                    }}
                >
                    <Ionicons
                        name='qr-code-outline'
                        size={16}
                        color={t.textPrimary}
                    />
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 13,
                            fontWeight: '600',
                        }}
                    >
                        {translate('party.entry.joinCodeButton')}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}
