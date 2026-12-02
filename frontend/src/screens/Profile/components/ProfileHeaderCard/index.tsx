import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, TouchableOpacity, View } from 'react-native'
import { ProfileCard } from '../ProfileCard'
import { type ProfileHeaderCardProps } from './types'

export function ProfileHeaderCard(props: ProfileHeaderCardProps) {
    const {
        name,
        email,
        avatar,
        isUpdatingAvatar = false,
        onPressAvatar,
    } = props
    const { t: theme } = useTheme()
    const { t } = useI18n()

    return (
        <ProfileCard>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                }}
            >
                <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={!onPressAvatar || isUpdatingAvatar}
                    onPress={onPressAvatar}
                    accessibilityRole='button'
                    accessibilityLabel={t('profile.avatar.changeAccessibility')}
                >
                    <UserAvatar
                        name={name}
                        avatar={avatar}
                        size={58}
                        showEditBadge={Boolean(onPressAvatar)}
                        isLoading={isUpdatingAvatar}
                    />
                </TouchableOpacity>

                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: theme.textPrimary,
                            fontSize: 20,
                            fontWeight: '700',
                        }}
                    >
                        {name}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: theme.textMuted,
                            fontSize: 13,
                            marginTop: 2,
                        }}
                    >
                        {email || t('navigation.profile')}
                    </Text>
                </View>
            </View>
        </ProfileCard>
    )
}
