import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { formatFriendLastWorkoutLabel } from '../../helpers'
import { type FriendListItemProps } from './types'

export function FriendListItem(props: FriendListItemProps) {
    const { friend, isLast, onPress, onRequestRemove } = props
    const { t } = useTheme()
    const { locale, t: translate } = useI18n()

    const subtitle = formatFriendLastWorkoutLabel(
        friend.lastWorkoutAt,
        locale,
        translate,
    )

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderBottomWidth: isLast ? 0 : 1,
                borderBottomColor: t.border,
            }}
        >
            <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onPress(friend)}
                style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingHorizontal: 14,
                    paddingVertical: 13,
                    minWidth: 0,
                }}
            >
                <UserAvatar
                    name={friend.name}
                    avatar={friend.avatar}
                    size={44}
                />

                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {friend.name}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textMuted,
                            fontSize: 12,
                            marginTop: 2,
                        }}
                    >
                        {subtitle}
                    </Text>
                </View>

                <Ionicons name='chevron-forward' size={18} color={t.textDim} />
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => onRequestRemove(friend)}
                hitSlop={8}
                accessibilityRole='button'
                accessibilityLabel={translate('friends.remove.title')}
                style={{
                    paddingHorizontal: 12,
                    paddingVertical: 14,
                }}
            >
                <Ionicons
                    name='person-remove-outline'
                    size={18}
                    color={t.textDim}
                />
            </TouchableOpacity>
        </View>
    )
}
