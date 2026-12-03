import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { PartyMemberSwitcherProps } from './types'

function getShortName(fullName: string) {
    return fullName.trim().split(/\s+/)[0] || fullName
}

export function PartyMemberSwitcher(props: PartyMemberSwitcherProps) {
    const {
        members,
        currentUserId,
        selectedUserId,
        totalExercises,
        isConnected,
        onSelectMember,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const sortedMembers = [...members].sort((a, b) => {
        if (a.userId === currentUserId) return -1
        if (b.userId === currentUserId) return 1
        return 0
    })

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderBottomWidth: 1,
                borderBottomColor: t.border,
                paddingVertical: 9,
                gap: 6,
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
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 8,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: isConnected ? t.successBg : t.surface,
                    }}
                >
                    <View
                        style={{
                            width: 6,
                            height: 6,
                            borderRadius: 999,
                            backgroundColor: isConnected
                                ? t.success
                                : t.textDim,
                        }}
                    />
                    <Text
                        style={{
                            color: isConnected ? t.success : t.textMuted,
                            fontSize: 11,
                            fontWeight: '700',
                        }}
                    >
                        {translate(
                            isConnected
                                ? 'party.switcher.live'
                                : 'party.switcher.offline',
                        )}
                    </Text>
                </View>

                {sortedMembers.map((member) => {
                    const isMe = member.userId === currentUserId
                    const isSelected = member.userId === selectedUserId
                    const isFinished = member.status === 'finished'
                    const currentExPos =
                        (member.liveState?.currentExerciseIndex ?? 0) + 1
                    const label = isMe
                        ? translate('party.common.you')
                        : getShortName(member.name)

                    return (
                        <TouchableOpacity
                            key={member.userId}
                            activeOpacity={0.78}
                            onPress={() => onSelectMember(member.userId)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 7,
                                paddingLeft: 6,
                                paddingRight: 11,
                                paddingVertical: 5,
                                borderRadius: 999,
                                backgroundColor: isSelected
                                    ? t.accentSoft
                                    : t.surface,
                                borderWidth: 1.5,
                                borderColor: isSelected ? t.accent : t.border,
                            }}
                        >
                            <View style={{ position: 'relative' }}>
                                <UserAvatar
                                    name={member.name}
                                    avatar={member.avatar}
                                    size={24}
                                />
                                <View
                                    style={{
                                        position: 'absolute',
                                        right: -1,
                                        bottom: -1,
                                        width: 8,
                                        height: 8,
                                        borderRadius: 999,
                                        backgroundColor: isFinished
                                            ? t.success
                                            : member.online
                                              ? t.success
                                              : t.textDim,
                                        borderWidth: 1.5,
                                        borderColor: isSelected
                                            ? t.accentSoft
                                            : t.surface,
                                    }}
                                />
                            </View>

                            <Text
                                numberOfLines={1}
                                style={{
                                    color: isSelected
                                        ? t.accent
                                        : t.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {label}
                            </Text>

                            {isFinished ? (
                                <Ionicons
                                    name='checkmark-circle'
                                    size={14}
                                    color={t.success}
                                />
                            ) : totalExercises > 0 ? (
                                <Text
                                    style={{
                                        color: isSelected
                                            ? t.accent
                                            : t.textMuted,
                                        fontSize: 11,
                                        fontWeight: '600',
                                    }}
                                >
                                    {Math.min(currentExPos, totalExercises)}/
                                    {totalExercises}
                                </Text>
                            ) : null}
                        </TouchableOpacity>
                    )
                })}
            </ScrollView>
        </View>
    )
}
