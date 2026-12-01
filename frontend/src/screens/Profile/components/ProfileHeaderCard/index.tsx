import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { getUserInitial } from '../../helpers'
import { ProfileCard } from '../ProfileCard'
import { type ProfileHeaderCardProps } from './types'

export function ProfileHeaderCard(props: ProfileHeaderCardProps) {
    const { name, email } = props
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
                <View
                    style={{
                        width: 54,
                        height: 54,
                        borderRadius: 27,
                        backgroundColor: theme.accent,
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 20,
                            fontWeight: '700',
                        }}
                    >
                        {getUserInitial(name)}
                    </Text>
                </View>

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
