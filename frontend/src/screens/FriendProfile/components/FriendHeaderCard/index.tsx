import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { type FriendHeaderCardProps } from './types'

export function FriendHeaderCard(props: FriendHeaderCardProps) {
    const { name, avatar, friendsSinceLabel, lastWorkoutLabel, streak } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: t.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
            }}
        >
            <UserAvatar name={name} avatar={avatar} size={60} />

            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.textPrimary,
                        fontSize: 19,
                        fontWeight: '700',
                    }}
                >
                    {name}
                </Text>
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.textMuted,
                        fontSize: 12,
                    }}
                >
                    {lastWorkoutLabel
                        ? `${translate('home.header.lastWorkout')}: ${lastWorkoutLabel}`
                        : translate('friends.noWorkoutsYet')}
                </Text>
                {friendsSinceLabel ? (
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textDim,
                            fontSize: 11,
                        }}
                    >
                        {translate('friendProfile.friendsSince', {
                            date: friendsSinceLabel,
                        })}
                    </Text>
                ) : null}
            </View>

            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: t.accentSoft,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 999,
                }}
            >
                <Ionicons name='flame' size={15} color={t.accent} />
                <Text
                    style={{
                        color: t.accent,
                        fontSize: 13,
                        fontWeight: '700',
                    }}
                >
                    {streak}d
                </Text>
            </View>
        </View>
    )
}
