import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { ActivityIndicator, Text, View } from 'react-native'
import { getUserInitials } from './helpers'
import { type UserAvatarProps } from './types'

export function UserAvatar(props: UserAvatarProps) {
    const {
        name,
        avatar,
        size = 44,
        ringColor,
        ringWidth = 2,
        showEditBadge = false,
        isLoading = false,
    } = props

    const { t } = useTheme()
    const trimmedAvatar = avatar?.trim() ?? ''
    const radius = size / 2
    const fontSize = Math.max(11, Math.round(size * 0.36))
    const badgeSize = Math.max(20, Math.round(size * 0.36))

    return (
        <View
            style={{
                width: size,
                height: size,
                position: 'relative',
            }}
        >
            <View
                style={{
                    width: size,
                    height: size,
                    borderRadius: radius,
                    backgroundColor: t.accent,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    borderWidth: ringColor ? ringWidth : 0,
                    borderColor: ringColor ?? 'transparent',
                }}
            >
                {trimmedAvatar ? (
                    <Image
                        source={{ uri: trimmedAvatar, cacheKey: trimmedAvatar }}
                        cachePolicy='memory-disk'
                        contentFit='cover'
                        transition={140}
                        style={{
                            width: '100%',
                            height: '100%',
                        }}
                    />
                ) : (
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.btnColor,
                            fontSize,
                            fontWeight: '700',
                        }}
                    >
                        {getUserInitials(name)}
                    </Text>
                )}

                {isLoading ? (
                    <View
                        style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundColor: 'rgba(0, 0, 0, 0.45)',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <ActivityIndicator size='small' color='#FFFFFF' />
                    </View>
                ) : null}
            </View>

            {showEditBadge ? (
                <View
                    style={{
                        position: 'absolute',
                        right: -2,
                        bottom: -2,
                        width: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeSize / 2,
                        backgroundColor: t.card,
                        borderWidth: 1.5,
                        borderColor: t.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons
                        name='camera'
                        size={Math.max(11, Math.round(badgeSize * 0.54))}
                        color={t.textPrimary}
                    />
                </View>
            ) : null}
        </View>
    )
}
